import { Stack } from 'expo-router';

export default function ActivityLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: true,
        title: 'Activité',
        headerBackTitle: 'Retour',
        headerStyle: {
          backgroundColor: '#ffffff',
        },
        headerTintColor: '#000000',
        headerShadowVisible: true,
      }}
    />
  );
}
