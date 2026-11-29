async function callDbApi(payload) {
  try {
    const res = await fetch('/api/db', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      return { data: null, error: new Error(json.error || res.statusText) };
    }
    return { data: json.data ?? null, error: null };
  } catch (error) {
    return { data: null, error };
  }
}

export const neonDb = {
  from(table) {
    return {
      select(columns = '*') {
        const filters = [];
        let single = false;

        const builder = {
          eq(column, value) {
            filters.push({ column, value });
            return builder;
          },
          maybeSingle() {
            single = true;
            return builder;
          },
          then(resolve) {
            return callDbApi({ action: 'select', table, columns, filters, single }).then(resolve);
          },
        };
        return builder;
      },

      insert(rows) {
        let single = false;

        const builder = {
          select() {
            return builder;
          },
          single() {
            single = true;
            return builder;
          },
          then(resolve) {
            return callDbApi({ action: 'insert', table, rows, single }).then(resolve);
          },
        };
        return builder;
      },

      update(values) {
        const filters = [];

        const builder = {
          eq(column, value) {
            filters.push({ column, value });
            return builder;
          },
          then(resolve) {
            return callDbApi({ action: 'update', table, values, filters }).then(resolve);
          },
        };
        return builder;
      },

      delete() {
        const filters = [];

        const builder = {
          eq(column, value) {
            filters.push({ column, value });
            return builder;
          },
          then(resolve) {
            return callDbApi({ action: 'delete', table, filters }).then(resolve);
          },
        };
        return builder;
      },
    };
  },
};
