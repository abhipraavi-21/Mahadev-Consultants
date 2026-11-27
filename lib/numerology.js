export const cells = [[4,'Rahu'],[9,'Mars'],[2,'Moon'],[3,'Jupiter'],[5,'Mercury'],[7,'Ketu'],[8,'Saturn'],[1,'Sun'],[6,'Venus']];
export function dateFrequency(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('Enter a valid birth date.');
  const date = new Date(value + 'T00:00:00Z');
  if (Number.isNaN(+date) || date.toISOString().slice(0,10) !== value || date > new Date() || date.getUTCFullYear() < 1) throw new Error('Enter a valid birth date.');
  const counts = Array(10).fill(0);
  for (const character of value.replaceAll('-', '')) counts[Number(character)]++;
  return counts;
}
const chaldean = ['AIJQY','BKR','CGLS','DMT','EHNX','UVW','OZ','FP'];
export function nameBreakdown(value) {
  const name = value.trim();
  if (!/^[A-Za-z .'-]{1,120}$/.test(name) || !/[A-Za-z]/.test(name)) throw new Error('Enter a Latin-script name, including initials if needed.');
  const letters = [...name.toUpperCase().replace(/[^A-Z]/g,'')].map(letter => ({letter, value: chaldean.findIndex(group => group.includes(letter)) + 1}));
  const compound = letters.reduce((sum,item) => sum + item.value, 0);
  const reduced = 1 + (compound - 1) % 9;
  const frequencies=Array(8).fill(0);
  for(const item of letters)frequencies[item.value-1]++;
  return {letters, compound, reduced, frequencies};
}
