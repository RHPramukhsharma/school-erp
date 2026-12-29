// In-memory store with the same methods as the DynamoDB store. Used by tests and local runs.
export function memoryStore() {
  const m = new Map(), k = (...a) => a.join('#');
  const store = {
    getUser: async e => m.get(k('USER', e)), putUser: async u => void m.set(k('USER', u.email), u),
    getSchool: async id => m.get(k('SCHOOL', id)), putSchool: async s => void m.set(k('SCHOOL', s.id), s),
    get: async (sid, type, id) => structuredClone(m.get(k('S', sid, type, id))),
    put: async (sid, type, item) => void m.set(k('S', sid, type, item.id), structuredClone(item)),
    list: async (sid, type) => [...m.entries()].filter(([key]) => key.startsWith(k('S', sid, type) + '#')).map(([, v]) => structuredClone(v)),
    getSlug: async x => m.get(k('SLUG', x)), putSlug: async x => void m.set(k('SLUG', x.slug), x),
    getVerify: async id => m.get(k('VERIFY', id)), putVerify: async v => void m.set(k('VERIFY', v.id), v),
    getOrder: async id => m.get(k('ORDER', id)), putOrder: async o => void m.set(k('ORDER', o.orderId), o),
    async applyPayment(sid, studentId, r) {
      if (m.has(k('S', sid, 'PAY', r.id))) return;
      const s = m.get(k('S', sid, 'STU', studentId)); s.paid += r.amt;
      m.set(k('S', sid, 'PAY', r.id), {...r, studentId});
    },
  };
  return store;
}
