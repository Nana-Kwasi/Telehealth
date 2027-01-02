import { useState } from 'react';
import { describePlace } from '../utils/homeCareGeo';

export default function useAddressAutofill() {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const detectAddress = async (onDetected) => {
    if (!navigator.geolocation) {
      setMessage('Location is unavailable on this browser. Please enter your address manually.');
      return;
    }
    setLoading(true);
    setMessage('');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const place = await describePlace(latitude, longitude);
          if (!place) throw new Error('no address');
          onDetected?.({
            ...place,
            latitude,
            longitude,
            geocodedAt: new Date().toISOString(),
          });
          setMessage('Location detected and address suggested.');
        } catch {
          setMessage('Could not reverse-detect your address. Please enter it manually.');
        } finally {
          setLoading(false);
        }
      },
      () => {
        setLoading(false);
        setMessage('Location access helps us provide better services like nearby pharmacies, labs, and doctors. You can continue manually, but some features may be limited.');
      },
      // maximumAge:0 — never accept a cached position for an explicit "use my
      // current location" action.
      { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 }
    );
  };

  return { detectAddress, loading, message };
}
