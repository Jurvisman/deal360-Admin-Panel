import { canGivePlan } from './businessForm';

const plan = (o) => ({ user_type: 'BUSINESS', is_active: 0, plan_name: 'Marketplace + MPOS', created_by: 'Plans page', ...o });

test('the team can give the plan also when the app does not sell it', () => {
  expect(canGivePlan(plan({}))).toBe(true);
  expect(canGivePlan(plan({ is_active: 1, created_by: null }))).toBe(true);
  expect(canGivePlan(plan({ plan_name: 'ERP' }))).toBe(false);
  expect(canGivePlan(plan({ created_by: null }))).toBe(false); // an old plan that is stopped
  expect(canGivePlan(plan({ is_active: 1, user_type: 'INDIVIDUAL' }))).toBe(false);
});
