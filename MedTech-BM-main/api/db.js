import { neon } from '@neondatabase/serverless';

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

    // ROTA SERVIDOR PARA BUSCAR TODAS AS UNIDADES PÚBLICAS DE BARRA MANSA NO CNES (SEM BLOQUEIO CORS)
    if (action === 'cnes_bm' || req.query?.action === 'cnes_bm') {
      const response = await fetch(
        'https://apidadosabertos.saude.gov.br/cnes/estabelecimentos?codigo_municipio=330040&limit=500',
        {
          headers: {
            'Accept': 'application/json',
            'User-Agent': 'MedTech-BM/1.0'
          }
        }
      );

      if (!response.ok) {
        return res.status(200).json({ data: [], error: `CNES HTTP ${response.status}` });
      }

      const json = await response.json();
      const listaBruta = json?.estabelecimentos || [];

      // Tipos de estabelecimento no CNES:
      // 01 = Posto de Saúde, 02 = Centro de Saúde/UBS, 04 = Policlínica,
      // 05 = Hospital Geral, 15 = Unidade Mista, 70 = CAPS, 73 = Pronto Atendimento / UPA
      const TIPOS_PUBLICOS_PERMITIDOS = new Set([1, 2, 4, 5, 15, 70, 73]);

      const unidades = listaBruta
        .filter((est) => {
          const tipo = Number(est.codigo_tipo_unidade);
          const atendeSus = String(est.estabelecimento_faz_atendimento_ambulatorial_sus || '').toUpperCase() === 'SIM' ||
                            Number(est.codigo_esfera_administrativa) === 3 || // Municipal
                            Number(est.codigo_esfera_administrativa) === 2;   // Estadual
          const nome = (est.nome_fantasia || est.nome_razao_social || '').toUpperCase();
          const ehPostoPorNome = /(UBS|USF|ESF|PSF|UPA|POSTO|POLICLINICA|CAPS|SANTA CASA|HOSPITAL|SAUDE DA FAMILIA)/.test(nome);

          return (TIPOS_PUBLICOS_PERMITIDOS.has(tipo) && atendeSus) || (atendeSus && ehPostoPorNome);
        })
        .map((est) => {
          const nomeBruto = (est.nome_fantasia || est.nome_razao_social || '').trim();
          const nomeFormatado = nomeBruto
            .toLowerCase()
            .replace(/(?:^|\s)\S/g, (l) => l.toUpperCase())
            .replace(/\bUbs\b/g, 'UBS')
            .replace(/\bUsf\b/g, 'USF')
            .replace(/\bEsf\b/g, 'ESF')
            .replace(/\bPsf\b/g, 'PSF')
            .replace(/\bUpa\b/g, 'UPA')
            .replace(/\bCaps\b/g, 'CAPS')
            .replace(/\bBm\b/g, 'BM');

          return {
            id: `cnes_${est.codigo_cnes}`,
            cnes: est.codigo_cnes,
            nome: nomeFormatado.includes('Barra Mansa') ? nomeFormatado : `${nomeFormatado} - Barra Mansa`,
            bairro: est.bairro_estabelecimento || '',
            endereco: est.endereco_estabelecimento || ''
          };
        })
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

      return res.status(200).json({ data: unidades, error: null });
    }

    // OPERAÇÕES PADRÃO DO BANCO DE DADOS NEON
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      return res.status(500).json({ error: { message: 'DATABASE_URL não configurada na Vercel.' } });
    }

    const sql = neon(databaseUrl);

    if (action === 'select') {
      const rows = await sql(`SELECT * FROM ${table}`);
      return res.status(200).json({ data: rows, error: null });
    }

    if (action === 'insert') {
      const registros = Array.isArray(data) ? data : [data];
      const resultados = [];

      for (const item of registros) {
        const keys = Object.keys(item);
        const values = Object.values(item);
        const placeholders = keys.map((_, i) => `$${i + 1}`).join(', ');
        const query = `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${placeholders}) RETURNING *`;
        const inserted = await sql(query, values);
        if (inserted && inserted[0]) resultados.push(inserted[0]);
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
      const updated = await sql(query, [...values, matchVal]);
      return res.status(200).json({ data: updated, error: null });
    }

    if (action === 'delete') {
      const matchKey = Object.keys(match)[0];
      const matchVal = match[matchKey];
      const query = `DELETE FROM ${table} WHERE ${matchKey} = $1 RETURNING *`;
      const deleted = await sql(query, [matchVal]);
      return res.status(200).json({ data: deleted, error: null });
    }

    return res.status(400).json({ error: { message: 'Ação inválida.' } });
  } catch (err) {
    console.error('Erro na API:', err);
    return res.status(500).json({ error: { message: err.message || 'Erro interno no servidor.' } });
  }
}
