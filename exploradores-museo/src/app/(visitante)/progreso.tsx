import { useCallback, useRef, useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator, Alert } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { API_URL } from '../../config/api';
import { visitanteFetch } from '../../utils/visitanteApi';
import { useVisitanteStore } from '../../store/useVisitanteStore';
import Zoomable from '../../components/Zoomable';

type InsigniaData = {
    id: number;
    nombre: string;
    descripcion: string;
    tipo: string;
    otorgadaEn: string;
};

type ProgresoData = {
    alias: string;
    puntosTotales: number;
    caminosCompletados: Array<{
        caminoId: number;
        nombre: string;
        descripcion?: string;
        duracion?: number;
        puntosGanados: number;
        completadoEn: string;
    }>;
};

const formatearFecha = (iso: string) => {
    const fecha = new Date(iso);
    return fecha.toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' });
};

export default function ProgresoScreen() {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { alias, logout } = useVisitanteStore();
    const scrollRef = useRef(null);

    const [progreso, setProgreso] = useState<ProgresoData | null>(null);
    const [insignias, setInsignias] = useState<InsigniaData[]>([]);
    const [todasInsignias, setTodasInsignias] = useState<Array<{ id: number; nombre: string; descripcion: string; activo: boolean }>>([]);
    const [cargando, setCargando] = useState(true);

    useFocusEffect(
        useCallback(() => {
            const fetchProgreso = async () => {
                const visitanteId = useVisitanteStore.getState().id;
                if (!visitanteId) {
                    setCargando(false);
                    return;
                }
                setCargando(true);
                try {
                    const response = await visitanteFetch(`${API_URL}/visitantes/${visitanteId}/progreso`);
                    if (response.ok) {
                        setProgreso(await response.json());
                    }
                    // Insignias obtenidas por el visitante (VIS11)
                    const respInsignias = await visitanteFetch(`${API_URL}/insignias/visitante/${visitanteId}`);
                    if (respInsignias.ok) {
                        setInsignias(await respInsignias.json());
                    }
                    // Catálogo completo (para mostrar también las que faltan ganar)
                    const respTodas = await fetch(`${API_URL}/insignias`);
                    if (respTodas.ok) {
                        setTodasInsignias(await respTodas.json());
                    }
                } catch (error) {
                    console.error('Error fetching progreso:', error);
                } finally {
                    setCargando(false);
                }
            };
            fetchProgreso();
        }, [])
    );

    if (cargando) {
        return (
            <View className="flex-1 bg-slate-50 items-center justify-center">
                <ActivityIndicator size="large" color="#3B82F6" />
                <Text className="mt-4 font-bold text-slate-500">Cargando tu progreso...</Text>
            </View>
        );
    }

    return (
        <Zoomable scrollRef={scrollRef}>
        <View className="flex-1 bg-slate-50" style={{ paddingTop: insets.top + 20 }}>

            <View className="px-6 mb-6">
                <Text className="text-base font-semibold text-blue-600 uppercase tracking-wider">
                    Mi Progreso
                </Text>
                <Text className="text-3xl font-black text-slate-800 tracking-tight mt-1">
                    ¡Hola, {progreso?.alias || alias}!
                </Text>
                <Text className="text-slate-500 font-medium mt-2">
                    {progreso && progreso.caminosCompletados.length > 0
                        ? 'Estos son los caminos que ya completaste.'
                        : 'Completá misiones en un camino para ver acá tus puntos y tu avance.'}
                </Text>
            </View>

            <ScrollView ref={scrollRef} className="flex-1 px-6" showsVerticalScrollIndicator={false}>
                <View className="gap-4 pb-10">
                    <View className="bg-blue-600 rounded-3xl p-5 shadow-sm flex-row items-start justify-between">
                        <View className="flex-1 pr-4">
                            <Text className="text-xl font-bold text-white mb-1">
                                {progreso?.puntosTotales ?? 0} PTS
                            </Text>
                            <Text className="text-sm text-blue-100">
                                Explorador · nivel {Math.floor((progreso?.puntosTotales ?? 0) / 100) + 1}
                            </Text>
                            <View className="h-2 rounded-full bg-white/25 mt-3 overflow-hidden">
                                <View
                                    className="h-2 rounded-full bg-amber-400"
                                    style={{ width: `${((progreso?.puntosTotales ?? 0) % 100)}%` }}
                                />
                            </View>
                            <Text className="text-xs text-blue-100 mt-1.5">
                                Faltan {(Math.floor((progreso?.puntosTotales ?? 0) / 100) + 1) * 100 - (progreso?.puntosTotales ?? 0)} pts para el nivel {Math.floor((progreso?.puntosTotales ?? 0) / 100) + 2}
                            </Text>
                        </View>
                        <View className="h-12 w-12 rounded-2xl bg-white/20 items-center justify-center shrink-0">
                            <MaterialCommunityIcons name="star-shooting" size={24} color="white" />
                        </View>
                    </View>

                    {/* Insignias obtenidas (VIS11) */}
                    {insignias.length > 0 && (
                        <>
                            <Text className="text-sm font-bold text-slate-400 uppercase tracking-widest mt-2">
                                Insignias obtenidas
                            </Text>
                            {insignias.map((insignia) => (
                                <View
                                    key={insignia.id}
                                    className="bg-white rounded-3xl p-4 border border-amber-200 shadow-sm flex-row items-center"
                                >
                                    <View className="h-11 w-11 rounded-2xl bg-amber-100 items-center justify-center shrink-0">
                                        <Ionicons name="medal" size={20} color="#b45309" />
                                    </View>
                                    <View className="flex-1 ml-3">
                                        <View className="flex-row items-center">
                                            <Text className="text-base font-bold text-slate-800">
                                                {insignia.nombre}
                                            </Text>
                                            <Text className="text-[10px] font-bold text-slate-400 ml-2">
                                                {formatearFecha(insignia.otorgadaEn)}
                                            </Text>
                                        </View>
                                        <Text className="text-xs text-slate-500 mt-0.5" numberOfLines={2}>
                                            {insignia.descripcion}
                                        </Text>
                                    </View>
                                </View>
                            ))}
                        </>
                    )}

                    {/* Insignias que faltan ganar: se muestran en gris, con la condición */}
                    {(() => {
                        const obtenidasIds = new Set(insignias.map(i => i.id));
                        const faltantes = todasInsignias.filter(i => i.activo && !obtenidasIds.has(i.id));
                        if (faltantes.length === 0) return null;
                        return (
                            <>
                                <Text className="text-sm font-bold text-slate-400 uppercase tracking-widest mt-2">
                                    Insignias por ganar ({insignias.length} de {todasInsignias.filter(i => i.activo).length})
                                </Text>
                                {faltantes.map((insignia) => (
                                    <View
                                        key={insignia.id}
                                        className="bg-white rounded-3xl p-4 border border-slate-200 shadow-sm flex-row items-center opacity-60"
                                    >
                                        <View className="h-11 w-11 rounded-2xl bg-slate-100 items-center justify-center shrink-0">
                                            <Ionicons name="lock-closed" size={18} color="#94a3b8" />
                                        </View>
                                        <View className="flex-1 ml-3">
                                            <Text className="text-base font-bold text-slate-600">{insignia.nombre}</Text>
                                            <Text className="text-xs text-slate-500 mt-0.5" numberOfLines={2}>
                                                {insignia.descripcion}
                                            </Text>
                                        </View>
                                    </View>
                                ))}
                            </>
                        );
                    })()}

                    {!progreso || progreso.caminosCompletados.length === 0 ? (
                        <View className="items-center justify-center py-10">
                            <MaterialCommunityIcons name="trophy-outline" size={48} color="#94a3b8" />
                            <Text className="text-center font-medium text-slate-400 mt-4">
                                Todavía no completaste ningún camino.
                            </Text>
                        </View>
                    ) : (
                        progreso.caminosCompletados.map((camino) => (
                            <Pressable
                                onPress={() => router.push({
                                    pathname: "/(visitante)/resultados-camino",
                                    params: { caminoId: camino.caminoId, origen: 'progreso' }
                                })}
                                key={camino.caminoId}
                                className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm active:scale-95 transition-transform"
                            >
                                <View className="flex-row items-start justify-between mb-4">
                                    <View className="flex-1 pr-4">
                                        <Text className="text-xl font-bold text-slate-800 mb-1">
                                            {camino.nombre}
                                        </Text>
                                        <Text className="text-sm text-slate-500" numberOfLines={2}>
                                            {camino.descripcion || `Completado el ${formatearFecha(camino.completadoEn)}`}
                                        </Text>
                                    </View>
                                    <View className="h-12 w-12 rounded-2xl bg-emerald-50 items-center justify-center shrink-0">
                                        <MaterialCommunityIcons name="check-decagram-outline" size={24} color="#10b981" />
                                    </View>
                                </View>

                                <View className="flex-row items-center gap-3">
                                    <View className="px-3 py-1.5 rounded-xl bg-amber-100">
                                        <Text className="text-xs font-bold text-amber-700">
                                            +{camino.puntosGanados} PTS
                                        </Text>
                                    </View>

                                    <View className="flex-row items-center bg-slate-100 px-3 py-1.5 rounded-xl">
                                        <Ionicons name="calendar-outline" size={14} color="#64748b" />
                                        <Text className="text-xs font-bold text-slate-600 ml-1">
                                            {formatearFecha(camino.completadoEn)}
                                        </Text>
                                    </View>

                                    {camino.duracion ? (
                                        <View className="flex-row items-center bg-slate-100 px-3 py-1.5 rounded-xl">
                                            <Ionicons name="time-outline" size={14} color="#64748b" />
                                            <Text className="text-xs font-bold text-slate-600 ml-1">
                                                {camino.duracion} min
                                            </Text>
                                        </View>
                                    ) : null}
                                </View>
                            </Pressable>
                        ))
                    )}

                    {/* Borrar mis datos (cuenta del visitante) */}
                    <Pressable
                        onPress={() => {
                            const visitanteId = useVisitanteStore.getState().id;
                            if (!visitanteId) return;
                            Alert.alert(
                                '¿Borrar tu alias y tu progreso?',
                                'Se eliminan tu alias, tus puntos, tus respuestas y tus insignias. Esta acción no se puede deshacer.',
                                [
                                    { text: 'Cancelar', style: 'cancel' },
                                    {
                                        text: 'Borrar mis datos',
                                        style: 'destructive',
                                        onPress: async () => {
                                            try {
                                                const resp = await visitanteFetch(`${API_URL}/visitantes/${visitanteId}`, { method: 'DELETE' });
                                                if (resp.ok || resp.status === 204) {
                                                    await logout();
                                                    router.replace('/');
                                                } else {
                                                    Alert.alert('Error', 'No se pudieron borrar tus datos. Intentá de nuevo.');
                                                }
                                            } catch {
                                                Alert.alert('Sin conexión', 'No pudimos borrar tus datos. Revisá tu conexión e intentá de nuevo.');
                                            }
                                        }
                                    }
                                ]
                            );
                        }}
                        className="mt-4 items-center active:opacity-70"
                        accessibilityLabel="Borrar mis datos"
                    >
                        <Text className="text-sm font-bold text-rose-600">Borrar mis datos</Text>
                    </Pressable>
                </View>
            </ScrollView>
        </View>
        </Zoomable>
    );
}
