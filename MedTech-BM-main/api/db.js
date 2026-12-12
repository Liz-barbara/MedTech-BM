import { neon } from '@neondatabase/serverless';

const UNIDADES_REAIS_BM = [
  'UBS Centro - Barra Mansa',
  'UBS Ano Bom - Barra Mansa',
  'UBS Vila Maria - Barra Mansa',
  'UBS Santa Rosa - Barra Mansa',
  'UBS Vista Alegre - Barra Mansa',
  'UBS Boa Sorte - Barra Mansa',
  'UBS Nove de Abril - Barra Mansa',
  'UBS Colônia Santo Antônio - Barra Mansa',
  'UPA 24h - Barra Mansa',
  'ESF Vila Nova - Barra Mansa',
  'ESF São Luiz - Barra Mansa',
  'ESF Jardim América - Barra Mansa',
  'ESF Vila Coringa - Barra Mansa',
  'ESF Vila Independência - Barra Mansa',
  'ESF Roselândia - Barra Mansa',
  'ESF Goiabal - Barra Mansa',
  'ESF Piteiras - Barra Mansa',
  'ESF Santa Clara - Barra Mansa',
  'ESF Paraíso de Cima - Barra Mansa',
  'ESF Paraíso de Baixo - Barra Mansa',
  'ESF Mangueira - Barra Mansa',
  'ESF Monte Cristo - Barra Mansa',
  'ESF Siderlândia - Barra Mansa',
  'ESF Belmonte - Barra Mansa',
  'ESF Getúlio Vargas - Barra Mansa',
  'ESF Bocaininha - Barra Mansa',
  'ESF Cotiara - Barra Mansa',
  'ESF Rialto - Barra Mansa',
  'ESF Amparo - Barra Mansa',
  'ESF Antônio Rocha - Barra Mansa',
  'ESF Floriano - Barra Mansa',
];

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const action = body.action || req.query?.action;
    const table = body.table || req.query?.table;
    const rawData = body.data ?? body.payload ?? body.values ?? null;
    const match = body.match || body.where || null;

    // 1. ROTA PARA LISTAR UNIDADES DE BARRA MANSA
    if (action === 'cnes_bm') {
      let unidadesCnes = [];
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 3500);
        const response = await fetch(
          'https://apidadosabertos.saude.gov.br/cnes/estabelecimentos?codigo_municipio=330040&limit=500',
          {
            signal: controller.signal,
            headers: { 'Accept': 'application/json', 'User-Agent': 'MedTech-BM/1.0' }
          }
        );
        clearTimeout(timeout);

        if (response.ok) {
          const json = await response.json();
          const listaBruta = json?.estabelecimentos || [];
          unidadesCnes = listaBruta
            .filter((est) => {
              const atendeSus =
                String(est.estabelecimento_faz_atendimento_ambulatorial_sus || '').toUpperCase() === 'SIM' ||
                [2, 3].includes(Number(est.codigo_esfera_administrativa));
              const nome = (est.nome_fantasia || est.nome_razao_social || '').toUpperCase();
              return atendeSus && /(UBS|USF|ESF|PSF|UPA|POSTO|POLICLINICA|CAPS|SANTA CASA|HOSPITAL)/.test(nome);
            })
            .map((est) => {
              const nomeBruto = (est.nome_fantasia || est.nome_razao_social || '').trim();
              const nomeFormatado = nomeBruto
                .toLowerCase()
                .replace(/(?:^|\s)\S/g, (l) => l.toUpperCase())
                .replace(/\b(Ubs|Usf|Esf|Psf|Upa|Caps|Bm)\b/g, (m) => m.toUpperCase());
              return nomeFormatado.includes('Barra Mansa') ? nomeFormatado : `${nomeFormatado} - Barra Mansa`;
            });
        }
      } catch (_) {}

      const unicas = Array.from(new Set([...UNIDADES_REAIS_BM, ...unidadesCnes])).sort((a, b) =>
        a.localeCompare(b, 'pt-BR')
      );

      const resultado = unicas.map((nome, idx) => ({
        id: `bm_${idx + 1}`,
        cnes: 3300400 + idx,
        nome
      }));

      return res.status(200).json({ data: resultado, error: null });
    }

    // 2. OPERAÇÕES DO BANCO NEON
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      return res.status(500).json({ error: { message: 'DATABASE_URL não configurada na Vercel.' } });
    }

    const sql = neon(databaseUrl);

    if (action === 'select') {
      const result = await sql.query(`SELECT * FROM ${table}`);
      const rows = Array.isArray(result) ? result : (result?.rows || []);
      return res.status(200).json({ data: rows, error: null });
    }

    if (action === 'insert') {
      if (!rawData || typeof rawData !== 'object') {
        return res.status(400).json({ error: { message: 'Payload vazio ou inválido.' } });
      }

      const registros = Array.isArray(rawData) ? rawData : [rawData];
      const resultados = [];

      const colsInfo = await sql.query(
        `SELECT column_name, data_type
         FROM information_schema.columns
         WHERE table_name = $1`,
        [table]
      );
      const colsRows = Array.isArray(colsInfo) ? colsInfo : (colsInfo?.rows || []);
      const colunasValidas = new Map(colsRows.map((c) => [c.column_name, c]));

      for (const item of registros) {
        if (!item || typeof item !== 'object') continue;
        const payload = { ...item };

        // Garante que posto_id exista em postos_saude antes de gravar em agendamentos
        if (table === 'agendamentos') {
          let postoValidoId = null;

          if (payload.posto_id !== undefined && payload.posto_id !== null) {
            try {
              const checkPosto = await sql.query(
                `SELECT id FROM postos_saude WHERE id::text = $1`,
                [String(payload.posto_id)]
              );
              const found = Array.isArray(checkPosto) ? checkPosto : (checkPosto?.rows || []);
              if (found[0]?.id !== undefined) postoValidoId = found[0].id;
            } catch (_) {}
          }

          if (!postoValidoId) {
            const nomePosto = payload.posto_nome || payload.posto || 'UBS Centro - Barra Mansa';
            try {
              const porNome = await sql.query(
                `SELECT id FROM postos_saude WHERE LOWER(nome) = LOWER($1) LIMIT 1`,
                [nomePosto]
              );
              const foundNome = Array.isArray(porNome) ? porNome : (porNome?.rows || []);
              if (foundNome[0]?.id !== undefined) {
                postoValidoId = foundNome[0].id;
              } else {
                const slug = nomePosto.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14) || 'unidade';
                const novoPosto = await sql.query(
                  `INSERT INTO postos_saude (nome, usuario, senha) VALUES ($1, $2, $3) RETURNING id`,
                  [nomePosto, `posto.${slug}`, 'bm2026']
                );
                const novoRows = Array.isArray(novoPosto) ? novoPosto : (novoPosto?.rows || []);
                if (novoRows[0]?.id !== undefined) postoValidoId = novoRows[0].id;
              }
            } catch (_) {
              try {
                const primeiro = await sql.query(`SELECT id FROM postos_saude LIMIT 1`);
                const primRows = Array.isArray(primeiro) ? primeiro : (primeiro?.rows || []);
                if (primRows[0]?.id !== undefined) postoValidoId = primRows[0].id;
              } catch (_) {}
            }
          }

          if (postoValidoId !== null) {
            payload.posto_id = postoValidoId;
          }
        }

        const filtrado = {};
        for (const [k, v] of Object.entries(payload)) {
          if (colunasValidas.size === 0 || colunasValidas.has(k)) {
            const meta = colunasValidas.get(k);
            if (meta && ['integer', 'bigint', 'numeric'].includes(meta.data_type) && v !== null && isNaN(Number(v))) {
              continue;
            }
            filtrado[k] = v;
          }
        }

        const keys = Object.keys(filtrado);
        const values = Object.values(filtrado);
        const placeholders = keys.map((_, i) => `$${i + 1}`).join(', ');
        const query = `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${placeholders}) RETURNING *`;
        const inserted = await sql.query(query, values);
        const rows = Array.isArray(inserted) ? inserted : (inserted?.rows || []);
        if (rows[0]) resultados.push(rows[0]);
      }

      return res.status(200).json({ data: Array.isArray(rawData) ? resultados : resultados[0], error: null });
    }

    if (action === 'update') {
      if (!rawData || typeof rawData !== 'object' || !match || typeof match !== 'object') {
        return res.status(400).json({ error: { message: 'Dados inválidos para atualização.' } });
      }
      const keys = Object.keys(rawData);
      const values = Object.values(rawData);
      const setClause = keys.map((k, i) => `${k} = $${i + 1}`).join(', ');
      const matchKey = Object.keys(match)[0];
      const matchVal = match[matchKey];
      const query = `UPDATE ${table} SET ${setClause} WHERE ${matchKey} = $${keys.length + 1} RETURNING *`;
      const updated = await sql.query(query, [...values, matchVal]);
      const rows = Array.isArray(updated) ? updated : (updated?.rows || []);
      return res.status(200).json({ data: rows, error: null });
    }

    if (action === 'delete') {
      if (!match || typeof match !== 'object') {
        return res.status(400).json({ error: { message: 'Filtro inválido para exclusão.' } });
      }
      const matchKey = Object.keys(match)[0];
      const matchVal = match[matchKey];
      const query = `DELETE FROM ${table} WHERE ${matchKey} = $1 RETURNING *`;
      const deleted = await sql.query(query, [matchVal]);
      const rows = Array.isArray(deleted) ? deleted : (deleted?.rows || []);
      return res.status(200).json({ data: rows, error: null });
    }

    return res.status(400).json({ error: { message: 'Ação inválida.' } });
  } catch (err) {
    console.error('Erro na API:', err);
    return res.status(500).json({ error: { message: err.message || 'Erro interno no servidor.' } });
  }
}
