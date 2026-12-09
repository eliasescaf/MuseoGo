import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

// Clave del JWT del administrador en el almacenamiento seguro del dispositivo.
// En web (sin SecureStore) se usa localStorage como respaldo de desarrollo.
const TOKEN_KEY = 'admin_token';

export async function guardarTokenAdmin(token: string): Promise<void> {
    if (Platform.OS === 'web') {
        localStorage.setItem(TOKEN_KEY, token);
        return;
    }
    await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function obtenerTokenAdmin(): Promise<string | null> {
    if (Platform.OS === 'web') {
        return localStorage.getItem(TOKEN_KEY);
    }
    return SecureStore.getItemAsync(TOKEN_KEY);
}

export async function borrarTokenAdmin(): Promise<void> {
    if (Platform.OS === 'web') {
        localStorage.removeItem(TOKEN_KEY);
        return;
    }
    await SecureStore.deleteItemAsync(TOKEN_KEY);
}
