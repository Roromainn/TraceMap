import { Stack } from 'expo-router';
import { useI18n } from '../../i18n';

export default function ActivityLayout() {
  const { t } = useI18n();
  return (
    <Stack
      screenOptions={{
        headerShown: true,
        title: t.detail.header,
        headerBackTitle: t.common.back,
        headerStyle: {
          backgroundColor: '#ffffff',
        },
        headerTintColor: '#000000',
        headerShadowVisible: true,
      }}
    />
  );
}
