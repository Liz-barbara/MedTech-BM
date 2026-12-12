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
  'Santa Casa de Misericórdia - BM',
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
  'Policlínica Municipal - Barra Mansa',
  'CAPS II - Barra Mansa',
  'CAPS AD - Barra Mansa',
  'Hospital da Mulher - Barra Mansa'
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
    const { action, table, data, match } = body;

    // ROTA PARA LISTAR TODAS AS UNIDADES DE BARRA MANSA (CNES + LISTA COMPLETA MUNICIPAL)
    if (action === 'cnes_bm' || req.query?.action === 'cnes_bm') {
      let unidadesCnes = [];
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 4000);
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
      } catch (_) {
        // Segue com a lista completa de Barra Mansa caso a API do governo esteja lenta/offline
      }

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

    // OPERAÇÕES DO BANCO NEON
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      return res.status(500).json({ error: { message: 'DATABASE_URL não configurada.' } });
    }

    const sql = neon(databaseUrl);

    if (action === 'select') {
      const result = await sql.query(`SELECT * FROM ${table}`);
      const rows = Array.isArray(result) ? result : (result?.rows || []);
      return res.status(200).json({ data: rows, error: null });
    }

    if (action === 'insert') {
      const registros = Array.isArray(data) ? data : [data];
      const resultados = [];

      // Descobre as colunas reais da tabela para nunca falhar por coluna extra (ex: posto_nome)
      const colsInfo = await sql.query(
        `SELECT column_name FROM information_schema.columns WHERE table_name = $1`,
        [table]
      );
      const colsRows = Array.isArray(colsInfo) ? colsInfo : (colsInfo?.rows || []);
      const colunasValidas = new Set(colsRows.map((c) => c.column_name));

      for (const item of registros) {
        const filtrado = {};
        for (const [k, v] of Object.entries(item)) {
          if (colunasValidas.size === 0 || colunasValidas.has(k)) {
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

      return res.status(200).json({ data: Array.isArray(data) ? resultados : resultados[0], error: null });
    }

    if (action === 'update') {
      const keys = Object.keys(data);
      const values = Object.values(data);
      const setClause = keys.map((k, i) => `${k} = $${i + 1}`).join(', ');
      const matchKey = Object.keys(match)[0];
      const matchVal = match[matchKey];
      const query = `UPDATE ${table} SET ${setClause} WHERE ${matchKey} = $${keys.length + 1} RETURNING *`;
      const updated = await sql.query(query, [...values, matchVal]);
      const rows = Array.isArray(updated) ? updated : (updated?.rows || []);
      return res.status(200).json({ data: rows, error: null });
    }

    if (action === 'delete') {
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
