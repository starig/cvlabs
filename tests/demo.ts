import { demo } from '../src/data/demo'
import { analyzeResume } from '../src/domain/analysis'
const report = analyzeResume(demo)
console.log('Покрытие', report.coveragePercent + '%')
for (const row of report.matches)
  console.log(row.requirement.label, row.status, row.points + '/' + row.possible)
console.log(JSON.stringify(report, null, 2))
