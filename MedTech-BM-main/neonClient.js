async function requestDb(payload) {
  const response = await fetch('/api/db', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  const json = await response.json();
  if (!response.ok || json.error) {
    return { data: null, error: json.error || { message: 'Erro na comunicação com o banco.' } };
  }
  return { data: json.data, error: null };
}

export const neonDb = {
  from(table) {
    return {
      async select() {
        return requestDb({ action: 'select', table });
      },
      async insert(data) {
        return requestDb({ action: 'insert', table, data });
      },
      update(data) {
        return {
          async eq(column, value) {
            return requestDb({ action: 'update', table, data, match: { [column]: value } });
          }
        };
      },
      delete() {
        return {
          async eq(column, value) {
            return requestDb({ action: 'delete', table, match: { [column]: value } });
          }
        };
      }
    };
  }
};
