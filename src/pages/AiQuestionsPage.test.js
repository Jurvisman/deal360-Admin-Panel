import { act, fireEvent, render, screen } from '@testing-library/react';
import * as api from '../services/adminApi';
import AiQuestionsPage from './AiQuestionsPage';

jest.mock('../services/adminApi');
const row = { questionId: 5, question: 'ketli item online che', times: 3, shop: 'Shop A', lastAt: '2026-12-28T17:30:00Z', solvedAt: null };
const open = async (canUpdate = true) => {
  render(<AiQuestionsPage token="t" canUpdate={canUpdate} />);
  await act(async () => {});
};

beforeEach(() => {
  window.innerWidth = 1440;
  api.getAiQuestions.mockResolvedValue({ data: { items: [row], total: 1 } });
  api.setAiQuestionSolved.mockResolvedValue({});
});

test('shows the open questions and marks one as done', async () => {
  await open();
  expect(screen.getByText('ketli item online che')).toBeInTheDocument();
  expect(screen.getByText('3 times')).toBeInTheDocument();
  expect(api.getAiQuestions).toHaveBeenLastCalledWith('t', { q: '', solved: false, page: 0, size: 25 });
  api.getAiQuestions.mockResolvedValue({ data: { items: [], total: 0 } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Mark done' })); });
  expect(api.setAiQuestionSolved).toHaveBeenCalledWith('t', 5, true);
  expect(screen.getByText('No open questions')).toBeInTheDocument();
});

test('the Done tab asks for the done ones; staff without the right only read', async () => {
  await open(false);
  expect(screen.queryByRole('button', { name: 'Mark done' })).toBeNull();
  await act(async () => { fireEvent.click(screen.getByRole('tab', { name: 'Done' })); });
  expect(api.getAiQuestions).toHaveBeenLastCalledWith('t', { q: '', solved: true, page: 0, size: 25 });
});
