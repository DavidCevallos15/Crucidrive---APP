import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { necesitaTutorial, recordarTutorial, TUTORIALES, type Tutorial, type TutorialId } from '../utils/tutoriales';

/**
 * Muestra un tutorial la primera vez que `activo` es true (spec 021, criterios 15 a 17) y lo
 * marca como visto al cerrarlo o saltarlo. Devuelve lo que hay que pasarle a `TutorialModal`.
 */
export const useTutorialPrimeraVez = (id: TutorialId, activo: boolean): { tutorial: Tutorial | null; cerrar(): void } => {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!activo) return undefined;
    let vivo = true;
    void necesitaTutorial(AsyncStorage, id).then((mostrar) => { if (vivo && mostrar) setVisible(true); });
    return () => { vivo = false; };
  }, [id, activo]);
  const cerrar = useCallback(() => { setVisible(false); void recordarTutorial(AsyncStorage, id); }, [id]);
  return { tutorial: visible ? TUTORIALES[id] : null, cerrar };
};
