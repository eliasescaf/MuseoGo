import { useState } from 'react';
import { View, Text, TextInput, Pressable, Alert, BackHandler, ActivityIndicator, ScrollView } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useEffect, useCallback } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { API_URL } from '../../../config/api';
import { visitanteFetch } from '../../../utils/visitanteApi';
import { useVisitanteStore } from '../../../store/useVisitanteStore';
import Zoomable from '../../../components/Zoomable';

export default function UnirseSalaScreen() {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { id: visitanteId } = useVisitanteStore();

    const [codigo, setCodigo] = useState('');
    const [uniendose, setUniendose] = useState(false);
    const [escaneando, setEscaneando] = useState(false);
    const [permisoCamara, pedirPermisoCamara] = useCameraPermissions();

    // Al volver a esta pantalla (ej. después de terminar una sala), arrancar limpio
    useFocusEffect(useCallback(() => {
        setUniendose(false);
        setEscaneando(false);
    }, []));

    useEffect(() => {
        const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
            router.replace('/(visitante)/caminos');
            return true;
        });
        return () => backHandler.remove();
    }, [router]);

    const unirse = async (pinOverride?: string) => {
        const pin = (pinOverride ?? codigo).trim();
        if (pin.length !== 6) {
            Alert.alert("Error", "El PIN tiene 6 dígitos");
            return;
        }
        if (uniendose) return;
        setUniendose(true);
        try {
            const respuesta = await visitanteFetch(`${API_URL}/salas/unirse`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ codigo: pin, visitanteId })
            });
            if (respuesta.ok) {
                const sala = await respuesta.json();
                // Resetear antes de navegar: si la pantalla queda en el stack,
                // el botón no debe volver con el spinner pegado
                setUniendose(false);
                setEscaneando(false);
                router.replace(`/(visitante)/sala/${sala.id}`);
            } else {
                const error = await respuesta.json().catch(() => null);
                Alert.alert("Error", error?.error ?? "No se pudo entrar a la sala");
                setUniendose(false);
            }
        } catch (error) {
            console.error(error);
            Alert.alert("Error", "No se pudo conectar al servidor");
            setUniendose(false);
        }
    };

    return (
        <Zoomable>
        <View className="flex-1 bg-slate-50" style={{ paddingTop: insets.top }}>
            <View className="flex-row items-center px-4 py-4 border-b border-slate-100 bg-white">
                <Pressable
                    onPress={() => router.replace('/(visitante)/caminos')}
                    className="p-2 -ml-2 active:bg-slate-100 rounded-full"
                >
                    <Ionicons name="arrow-back" size={24} color="#334155" />
                </Pressable>
                <Text className="text-lg font-bold text-slate-800 ml-2">Unirse a una sala</Text>
            </View>

            <ScrollView className="flex-1" contentContainerStyle={{ paddingHorizontal: 24, paddingTop: 40, paddingBottom: 48 }} showsVerticalScrollIndicator={false}>
                <View className="items-center mb-10">
                    <View className="h-20 w-20 rounded-3xl bg-blue-50 items-center justify-center mb-4 border border-blue-100">
                        <MaterialCommunityIcons name="account-group" size={38} color="#2563eb" />
                    </View>
                    <Text className="text-2xl font-black text-slate-800 text-center">
                        Explorá con tu grupo
                    </Text>
                    <Text className="text-center text-slate-500 mt-2 leading-relaxed">
                        Ingresá el PIN de 6 dígitos que te compartió el anfitrión de la sala.
                    </Text>
                </View>

                <View className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm">
                    <Text className="text-sm font-bold text-slate-700 mb-2 ml-1">
                        PIN de la sala
                    </Text>
                    <TextInput
                        placeholder="000000"
                        keyboardType="number-pad"
                        maxLength={6}
                        value={codigo}
                        onChangeText={(texto) => setCodigo(texto.replace(/[^0-9]/g, ''))}
                        className="w-full rounded-2xl border border-slate-300 bg-white px-4 text-center text-3xl font-black tracking-[10px] text-slate-800"
                        style={{ height: 64 }}
                        autoFocus
                    />
                    <Text className="text-xs text-slate-400 mt-1 ml-1 text-center">
                        Escribí el PIN de 6 dígitos que te pasó el anfitrión de la sala.
                    </Text>
                    <Pressable
                        onPress={() => unirse()}
                        disabled={uniendose || codigo.trim().length !== 6}
                        className={`h-14 rounded-2xl items-center justify-center flex-row mt-4 ${
                            codigo.trim().length === 6 && !uniendose
                                ? 'bg-blue-600 active:bg-blue-700'
                                : 'bg-slate-300'
                        }`}
                    >
                        {uniendose ? (
                            <ActivityIndicator color="white" />
                        ) : (
                            <>
                                <MaterialCommunityIcons name="login-variant" size={20} color="white" />
                                <Text className="text-white font-bold text-lg ml-2">Entrar a la sala</Text>
                            </>
                        )}
                    </Pressable>

                    {!escaneando ? (
                        <Pressable
                            onPress={async () => {
                                if (!permisoCamara?.granted) {
                                    const pedido = await pedirPermisoCamara();
                                    if (!pedido.granted) {
                                        Alert.alert('Sin permiso de cámara', 'Necesitamos la cámara solo para leer el QR del anfitrión. También podés escribir el PIN a mano.');
                                        return;
                                    }
                                }
                                setEscaneando(true);
                            }}
                            className="flex-row items-center justify-center mt-4 active:opacity-70"
                            accessibilityLabel="Escanear QR del anfitrión"
                        >
                            <MaterialCommunityIcons name="qrcode-scan" size={20} color="#2563eb" />
                            <Text className="text-blue-700 font-bold ml-2">Escanear el QR del anfitrión</Text>
                        </Pressable>
                    ) : (
                        <View className="mt-4">
                            <View className="rounded-3xl overflow-hidden border border-slate-200" style={{ height: 260 }}>
                                <CameraView
                                    style={{ flex: 1 }}
                                    facing="back"
                                    barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                                    onBarcodeScanned={({ data }) => {
                                        const pin = (data || '').replace(/\D/g, '').slice(0, 6);
                                        setEscaneando(false);
                                        if (pin.length === 6) {
                                            setCodigo(pin);
                                            unirse(pin);
                                        } else {
                                            Alert.alert('QR no válido', 'Ese QR no parece un PIN de sala. Escribilo a mano.');
                                        }
                                    }}
                                />
                            </View>
                            <Text className="text-center text-slate-500 text-sm mt-2">Apuntá al QR que muestra el anfitrión</Text>
                            <Pressable onPress={() => setEscaneando(false)} className="items-center mt-2">
                                <Text className="text-slate-500 font-bold">Cancelar</Text>
                            </Pressable>
                        </View>
                    )}
                </View>
            </ScrollView>
        </View>
        </Zoomable>
    );
}
