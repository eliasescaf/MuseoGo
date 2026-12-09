import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

// JWT propio del visitante (emitido al registrar el alias), guardado en
// SecureStore como la sesión del administrador.
const TOKEN_KEY = 'visitante_token';

export async function guardarTokenVisitante(token: string): Promise<void> {
    if (Platform.OS === 'web') {
        localStorage.setItem(TOKEN_KEY, token);
        return;
    }
    await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function obtenerTokenVisitante(): Promise<string | null> {
    if (Platform.OS === 'web') {
        return localStorage.getItem(TOKEN_KEY);
    }
    return SecureStore.getItemAsync(TOKEN_KEY);
}

export async function borrarTokenVisitante(): Promise<void> {
    if (Platform.OS === 'web') {
        localStorage.removeItem(TOKEN_KEY);
        return;
    }
    await SecureStore.deleteItemAsync(TOKEN_KEY);
}
