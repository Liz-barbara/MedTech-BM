import { neon } from '@neondatabase/serverless';

const validCol = (c) => /^[a-zA-Z0-9_]+$/.test(c);

const ALLOWED_TABLES = [
  'cidadaos',
  'postos_saude',
  'agendamentos',
  'grades',
  'grades_vagas',
  'exames',
  'mensagens_chat'
];

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const sql = neon(process.env.DATABASE_URL);
    const { action, table, columns, filters, rows, values, single } = req.body;

    if (!ALLOWED_TABLES.includes(table)) {
      return res.status(400).json({ error: `Tabela "${table}" não permitida` });
    }

    if (action === 'select') {
      let cols = '*';
      if (columns && columns !== '*') {
        const list = columns.split(',').map(c => c.trim());
        if (!list.every(validCol)) return res.status(400).json({ error: 'Coluna inválida' });
        cols = list.map(c => `"${c}"`).join(', ');
      }
      let query = `SELECT ${cols} FROM "${table}"`;
      const params = [];

      if (filters && filters.length > 0) {
        const clauses = filters.map((f, i) => {
          if (!validCol(f.column)) throw new Error('Coluna de filtro inválida');
          params.push(f.value);
          return `"${f.column}" = $${i + 1}`;
        });
        query += ` WHERE ${clauses.join(' AND ')}`;
      }
      if (single) query += ' LIMIT 1';

      const data = await sql.query(query, params);
      return res.status(200).json({ data: single ? (data[0] || null) : data });
    }

    if (action === 'insert') {
      // Bloqueia qualquer tentativa de criar postos pelo site
      if (table === 'postos_saude') {
        return res.status(403).json({ error: 'Cadastro de postos de saúde bloqueado. Contate a administração.' });
      }

      const row = Array.isArray(rows) ? rows[0] : rows;
      const keys = Object.keys(row);
      if (!keys.length || !keys.every(validCol)) return res.status(400).json({ error: 'Colunas inválidas' });
      const cols = keys.map(k => `"${k}"`).join(', ');
      const placeholders = keys.map((_, i) => `$${i + 1}`).join(', ');
      const params = Object.values(row);

      const query = `INSERT INTO "${table}" (${cols}) VALUES (${placeholders}) RETURNING *`;
      const data = await sql.query(query, params);
      return res.status(200).json({ data: single ? data[0] : data });
    }

    if (action === 'update') {
      const keys = Object.keys(values || {});
      if (!keys.length || !keys.every(validCol)) return res.status(400).json({ error: 'Colunas inválidas' });
      if (!filters || filters.length === 0) return res.status(400).json({ error: 'Filtro obrigatório no update' });

      const params = Object.values(values);
      const sets = keys.map((k, i) => `"${k}" = $${i + 1}`).join(', ');

      const clauses = filters.map((f, i) => {
        if (!validCol(f.column)) throw new Error('Coluna de filtro inválida');
        params.push(f.value);
        return `"${f.column}" = $${keys.length + i + 1}`;
      });

      const query = `UPDATE "${table}" SET ${sets} WHERE ${clauses.join(' AND ')}`;
      await sql.query(query, params);
      return res.status(200).json({ data: null });
    }

    if (action === 'delete') {
      if (!filters || filters.length === 0) return res.status(400).json({ error: 'Filtro obrigatório no delete' });
      const params = [];
      const clauses = filters.map((f, i) => {
        if (!validCol(f.column)) throw new Error('Coluna de filtro inválida');
        params.push(f.value);
        return `"${f.column}" = $${i + 1}`;
      });
      const query = `DELETE FROM "${table}" WHERE ${clauses.join(' AND ')}`;
      await sql.query(query, params);
      return res.status(200).json({ data: null });
    }

    return res.status(400).json({ error: 'Ação inválida' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}