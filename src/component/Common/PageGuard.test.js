import React from 'react';
import { render, screen } from '@testing-library/react';
import PageGuard from './PageGuard';

let mockPath = '/bad';
jest.mock('react-router-dom', () => ({ useLocation: () => ({ pathname: mockPath }) }), { virtual: true });

const Page = () => { if (mockPath === '/bad') throw new Error('boom'); return <p>Good page</p>; };
const App = () => <><nav>Menu</nav><PageGuard><Page /></PageGuard></>;

test('a faulty page leaves the menu in place and recovers on the next page', () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  const { rerender } = render(<App />);
  expect(screen.getByText('This page could not open')).toBeTruthy();
  expect(screen.getByText('Menu')).toBeTruthy();
  mockPath = '/good';
  rerender(<App />);
  expect(screen.getByText('Good page')).toBeTruthy();
});
