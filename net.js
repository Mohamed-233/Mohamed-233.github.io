// a phone on a weak network drops a file now and then: ask again before giving up
export const again = async (f, times = 4) => { for (let i = 1; ; i++) try { return await f(); } catch (e) { if (i >= times) throw e; await new Promise(r => setTimeout(r, 350 * i * i)); } };
export const get = (url, o) => again(async () => { const r = await fetch(url, o); if (!r.ok) throw new Error(url + ' ' + r.status); return r; });
