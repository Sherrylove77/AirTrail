import AsyncStorage from '@react-native-async-storage/async-storage';

export async function getSecret(key: string): Promise<string> {
  try {
    return (await AsyncStorage.getItem(key)) ?? '';
  } catch {
    return '';
  }
}

export async function setSecret(key: string, value: string): Promise<void> {
  if (value) await AsyncStorage.setItem(key, value);
  else await AsyncStorage.removeItem(key);
}
