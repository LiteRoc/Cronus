import { monthlyInventory } from '../equipmentBilling.js';

const assets = [{ id:'one' }];
const add = {status:'applied', changeType:'add', date:new Date('2025-06-15'), items:[{assetId:'one'}]};
const earlier = {...add, date:new Date('2025-02-01')};
function rows(amendments, items = [], month = '2025-05') {
  return monthlyInventory({startDate:new Date('2025-01-01'), endDate:new Date('2026-01-01'),
    amendments}, assets, items, month);
}

test('use the first applied date regardless of amendment sequence or draft dates', () => {
  expect(rows([add,{...earlier,status:'draft'}])[0].coverageStart).toBe('2025-06-15');
  expect(rows([add,earlier])).toEqual(assets);
  expect(rows([add], [], '2025-06')).toEqual(assets);
});

test.each([
  [], [{...add,status:'draft'}], [{...add,excludeFromFinancials:true}],
  [{...add,date:new Date('invalid')}], [{...add,date:new Date('2026-03-01')}],
  [add,{...earlier,changeType:'remove'}], [add,{...earlier,changeType:'update'}],
  [add,{...add,changeType:'remove'}],
].map(amendments=>[amendments]))('keep uncertain history in review %#', amendments => {
  expect(rows(amendments)).toEqual(assets);
});

test('even an ended earlier decision prevents automatic classification', () => {
  expect(rows([add],[{assetId:'one',from:'2025-01',until:'2025-03'}])).toEqual(assets);
});
