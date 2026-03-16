const { parseCSV } = require('./csv-parser');
const cases = parseCSV('../lls_qa_element.csv');
const issues = cases.filter(c => !c.expectedDataLayer);
console.log(issues.length === 0 ? 'ALL ' + cases.length + ' cases parsed OK' : 'Failed: ' + issues.map(c => 'Ref ' + c.ref).join(', '));
for (const c of cases) {
  const dl = c.expectedDataLayer;
  const clickID = dl && dl.click ? dl.click.clickID : '(no click)';
  console.log('Ref', String(c.ref).padStart(2), c.eventType.padEnd(8), '| clickID:', clickID);
}
