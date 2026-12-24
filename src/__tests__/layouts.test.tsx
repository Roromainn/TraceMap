import React from 'react';
import { Alert } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import RootLayout from '../app/_layout';
import AuthLayout from '../app/(auth)/_layout';
import SignInScreen from '../app/(auth)/sign-in';
import SignUpScreen from '../app/(auth)/sign-up';
import TabsLayout from '../app/(tabs)/_layout';
import ActivityLayout from '../app/activity/_layout';
import { useMapStore } from '../stores/mapStore';
import { useSessionStore } from '../stores/sessionStore';
import { supabase } from './helpers/supabaseMock';
import { route, router, navigateToTab } from './helpers/routerMock';

jest.mock('expo-router', () => require('./helpers/routerMock'));
jest.mock('expo-router/js-tabs', () => require('./helpers/routerMock'));

const signedOut = () => useSessionStore.setState({ user: null, session: null, isLoading: true });

describe('root layout', () => {
  const unsubscribe = jest.fn();
  const startWith = (session: unknown) =>
    supabase.auth.onAuthStateChange.mockImplementation((callback: any) => {
      callback('INITIAL_SESSION', session);
      return { data: { subscription: { unsubscribe } } };
    });

  beforeEach(() => {
    jest.clearAllMocks();
    signedOut();
  });

  it('sends a signed-out visitor to sign in', () => {
    route.segments = ['(tabs)'];
    startWith(null);
    useMapStore.setState({ dateFilter: { preset: '7d' } });
    render(<RootLayout />).unmount();
    expect(router.replace).toHaveBeenCalledWith('/(auth)/sign-in');
    expect(unsubscribe).toHaveBeenCalled();
    expect(useMapStore.getState().dateFilter).toEqual({ preset: 'all' });
  });

  it('sends a signed-in user to the tabs', () => {
    route.segments = ['(auth)'];
    startWith({ user: { id: 'u1' } });
    render(<RootLayout />);
    expect(router.replace).toHaveBeenCalledWith('/(tabs)');
  });
});

describe('other layouts', () => {
  it('render their navigator', () => {
    expect(render(<AuthLayout />).getByTestId('stack')).toBeTruthy();
    expect(render(<ActivityLayout />).getByTestId('stack')).toBeTruthy();
  });

  it('shows three tabs, loads activities and navigates', () => {
    const loadActivities = jest.fn();
    useMapStore.setState({ loadActivities });
    const screen = render(<TabsLayout />);
    expect(loadActivities).toHaveBeenCalled();
    fireEvent.press(screen.getByLabelText('Profile'));
    expect(navigateToTab).toHaveBeenCalledWith('profile');
    expect(screen.getByLabelText('Feed').props.accessibilityState).toEqual({ selected: true });
  });
});

describe('sign in and sign up', () => {
  const signIn = jest.fn();
  const signUp = jest.fn();
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});

  beforeEach(() => {
    jest.clearAllMocks();
    signedOut();
    useSessionStore.setState({ signIn, signUp });
  });

  const fill = (ui: React.ReactElement, button: string) => {
    const screen = render(ui);
    fireEvent.changeText(screen.getByLabelText('Email'), ' a@b.test ');
    fireEvent.changeText(screen.getByLabelText('Password'), 'x');
    fireEvent.press(screen.getByText(button));
  };

  it('signs in and reports an unreachable server', async () => {
    signIn.mockRejectedValueOnce(new Error('Network request failed'));
    fill(<SignInScreen />, 'Sign In');
    await waitFor(() => expect(alert).toHaveBeenCalledWith('Sign In Error', expect.stringMatching(/cannot reach/i)));
    expect(signIn).toHaveBeenCalledWith(' a@b.test ', 'x'); // le store retire les espaces
  });

  it('asks to confirm the e-mail after sign up', async () => {
    fill(<SignUpScreen />, 'Sign Up');
    await waitFor(() => expect(alert).toHaveBeenCalledWith('Check your email', expect.any(String)));
    expect(signUp).toHaveBeenCalledWith(' a@b.test ', 'x');
  });

  it('says nothing when the account is signed in at once, and shows errors', async () => {
    signUp.mockResolvedValueOnce(true);
    fill(<SignUpScreen />, 'Sign Up');
    await waitFor(() => expect(signUp).toHaveBeenCalled());
    expect(alert).not.toHaveBeenCalled();
    signUp.mockRejectedValueOnce(new Error('taken'));
    fill(<SignUpScreen />, 'Sign Up');
    await waitFor(() => expect(alert).toHaveBeenCalledWith('Sign Up Error', 'taken'));
  });
});
