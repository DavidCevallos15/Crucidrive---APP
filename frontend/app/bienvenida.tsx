import React, { useCallback } from 'react';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { WelcomeScreen } from '../src/screens/WelcomeScreen';
import { rememberWelcome } from '../src/utils/welcomePreference';

/**
 * Presentación de CruciDrive a pedido (spec 021, criterios 9 y 10): botón «Inicio» del mapa
 * o del menú, con o sin sesión. «Regresar» y los botones de servicio vuelven a donde estaba.
 */
export default function WelcomePreview() {
  const router = useRouter();
  const presented = useCallback(() => { void rememberWelcome(AsyncStorage); }, []);
  const volver = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);
  return <WelcomeScreen onPresented={presented} onContinue={() => { presented(); volver(); }} onRegresar={router.canGoBack() ? volver : undefined} />;
}
