import { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, ActivityIndicator, ScrollView, BackHandler, Animated, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import FontAwesome5 from '@expo/vector-icons/FontAwesome5';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { API_URL } from '../../config/api';
import { visitanteFetch } from '../../utils/visitanteApi';
import { useVisitanteStore } from '../../store/useVisitanteStore';
import Zoomable from '../../components/Zoomable';

type InsigniaObtenida = {
    id: number;
    nombre: string;
    descripcion: string;
};

type Desbloqueado = {
    id: number;
    nombre: string;
    descripcion: string;
    duracion: number;
};

type Estadisticas = {
    pistasUsadas: number;
    intentosFallidos: number;
    misionesPerfectas: number;
};

const COLORES_CONFETI = ['#F59E0B', '#2563EB', '#059669', '#DB2777', '#7C3AED'];

// Festejo al completar el camino: lluvia de papelitos sobre el resumen (sin librerías)
function ConfettiCelebracion() {
    const { width, height } = useWindowDimensions();
    const progreso = useRef(new Animated.Value(0)).current;
    const piezas = Array.from({ length: 42 }, (_, i) => ({
        x: (((i * 97) % 100) / 100) * width,
        rotaciones: 2 + (i % 3),
        color: COLORES_CONFETI[i % COLORES_CONFETI.length],
        size: 8 + (i % 4) * 2,
    }));

    useEffect(() => {
        Animated.timing(progreso, { toValue: 1, duration: 4200, useNativeDriver: true }).start();
    }, [progreso]);

    return (
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: height * 0.75, zIndex: 10 }}>
            {piezas.map((pieza, i) => (
                <Animated.View
                    key={i}
                    style={{
                        position: 'absolute',
                        left: pieza.x,
                        top: 0,
                        width: pieza.size,
                        height: pieza.size * 0.6,
                        backgroundColor: pieza.color,
                        borderRadius: 2,
                        opacity: progreso.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] }),
                        transform: [
                            { translateY: progreso.interpolate({ inputRange: [0, 1], outputRange: [-30, height * 0.75] }) },
                            { rotate: progreso.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${360 * pieza.rotaciones}deg`] }) },
                        ],
                    }}
                />
            ))}
        </View>
    );
}

export default function ResultadosCaminoScreen() {
    const { caminoId, origen } = useLocalSearchParams();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { id: visitanteId, alias } = useVisitanteStore();
    const scrollRef = useRef(null);

    const [cargando, setCargando] = useState(true);
    const [resultados, setResultados] = useState({
        puntosObtenidos: 0,
        puntosPosibles: 0,
        misionesCorrectas: 0,
        totalMisiones: 0,
        tituloCamino: 'Tu Camino',
        puntosTotalesHistoricos: 0,
        estadisticas: { pistasUsadas: 0, intentosFallidos: 0, misionesPerfectas: 0 } as Estadisticas,
        insigniasObtenidas: [] as InsigniaObtenida[],
        insigniasNuevas: [] as InsigniaObtenida[],
        desbloqueados: [] as Desbloqueado[],
    });
    // Multijugador: posición en el ranking del grupo, si hay una sala activa de este camino
    const [salaInfo, setSalaInfo] = useState<{
        id: number;
        codigo: string;
        estado: string;
        posicion: number;
        total: number;
        puntos: number;
    } | null>(null);

    // Si se entró desde Mi Progreso, el atrás del sistema vuelve al progreso
    // (sin esto, el sistema te largaba a la tab Explorar).
    useEffect(() => {
        if (origen !== 'progreso') return;
        const sub = BackHandler.addEventListener('hardwareBackPress', () => {
            router.replace('/(visitante)/progreso');
            return true;
        });
        return () => sub.remove();
    }, [origen, router]);

    useEffect(() => {
        const fetchResultados = async () => {
            try {
                // Primero se finaliza (POST: verifica que todas las misiones tengan
                // intento, marca completado y otorga insignias). Si todavía faltan
                // misiones, el servidor responde 409 y se muestra la vista previa (GET).
                const finResponse = visitanteId
                    ? await visitanteFetch(`${API_URL}/visitantes/${visitanteId}/caminos/${caminoId}/finalizar`, { method: 'POST' })
                    : null;
                const response = finResponse?.ok
                    ? finResponse
                    : await visitanteFetch(`${API_URL}/visitantes/${visitanteId}/caminos/${caminoId}/resultados`);

                if (response.ok) {
                    const data = await response.json();
                    setResultados({
                        puntosObtenidos: data.puntosGanados || 0,
                        puntosPosibles: data.puntosPosibles || 0,
                        misionesCorrectas: data.misionesCorrectas || 0,
                        totalMisiones: data.totalMisiones || 0,
                        tituloCamino: data.camino?.titulo || 'Camino Completado',
                        puntosTotalesHistoricos: data.puntosTotalesHistoricos || 0,
                        estadisticas: {
                            pistasUsadas: data.estadisticas?.pistasUsadas || 0,
                            intentosFallidos: data.estadisticas?.intentosFallidos || 0,
                            misionesPerfectas: data.estadisticas?.misionesPerfectas || 0,
                        },
                        desbloqueados: data.desbloqueados || [],
                        insigniasObtenidas: data.insigniasObtenidas || [],
                        insigniasNuevas: data.insigniasNuevas || [],
                    });
                }

                // Multijugador: si hay una sala activa de este camino, traigo la
                // posición en el ranking del grupo para mostrarla acá
                if (visitanteId) {
                    const salaResponse = await visitanteFetch(`${API_URL}/salas/activa/${visitanteId}`);
                    const sala = await salaResponse.json();
                    if (sala?.id && sala?.camino?.id === Number(caminoId)) {
                        const detalleSala = await visitanteFetch(`${API_URL}/salas/${sala.id}`).then(r => r.json());
                        const filas = [...(detalleSala.participantes ?? [])].sort(
                            (a: any, b: any) => b.puntos - a.puntos
                        );
                        const mias = filas.find((p: any) => p.visitanteId === visitanteId);
                        setSalaInfo({
                            id: sala.id,
                            codigo: sala.codigo,
                            estado: detalleSala.estado ?? sala.estado,
                            posicion: filas.findIndex((p: any) => p.visitanteId === visitanteId) + 1,
                            total: filas.length,
                            puntos: mias?.puntos ?? 0,
                        });
                    }
                }
            } catch (error) {
                console.error("Error al obtener resultados:", error);
            } finally {
                setCargando(false);
            }
        };

        if (caminoId && visitanteId) {
            fetchResultados();
        } else {
            setCargando(false);
        }
    }, [caminoId, visitanteId]);

    if (cargando) {
        return (
            <View className="flex-1 bg-slate-50 items-center justify-center">
                <ActivityIndicator size="large" color="#d97706" />
                <Text className="mt-4 font-bold text-slate-500">Calculando tu puntaje final...</Text>
            </View>
        );
    }

    return (
        <Zoomable scrollRef={scrollRef}>
        <View className="flex-1 bg-slate-50">
            {resultados.puntosObtenidos > 0 && <ConfettiCelebracion />}
            <ScrollView
                ref={scrollRef}
                contentContainerStyle={{
                    paddingHorizontal: 24,
                    paddingTop: insets.top + 32,
                    paddingBottom: insets.bottom + 24,
                }}
                showsVerticalScrollIndicator={false}
            >
                <View className="items-center mb-8">
                    <View className="w-28 h-28 bg-amber-100 rounded-full items-center justify-center mb-6 border-4 border-amber-200 shadow-sm">
                        <FontAwesome5 name="trophy" size={50} color="#d97706" />
                    </View>
                    <Text className="text-sm font-bold text-amber-600 uppercase tracking-widest mb-2">
                        ¡Misión Cumplida, {alias}!
                    </Text>
                    <Text className="text-3xl font-black text-slate-800 text-center leading-tight">
                        {resultados.tituloCamino}
                    </Text>
                </View>

                <View className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm mb-6">
                    <Text className="text-center text-slate-500 font-medium mb-6">
                        Resumen de tu expedición en el museo
                    </Text>

                    <View className="flex-row items-center justify-between mb-4 bg-slate-50 p-4 rounded-2xl border border-slate-100">
                        <View className="flex-row items-center gap-3">
                            <View className="w-10 h-10 bg-emerald-100 rounded-full items-center justify-center">
                                <Ionicons name="checkmark-done" size={20} color="#10b981" />
                            </View>
                            <View>
                                <Text className="text-sm text-slate-500 font-medium">Misiones resueltas</Text>
                                <Text className="text-lg font-black text-slate-800">
                                    {resultados.misionesCorrectas} <Text className="text-sm font-medium text-slate-400">/ {resultados.totalMisiones}</Text>
                                </Text>
                            </View>
                        </View>
                    </View>

                    <View className="flex-row items-center justify-between bg-amber-50 p-4 rounded-2xl border border-amber-100 mb-4">
                        <View className="flex-row items-center gap-3">
                            <View className="w-10 h-10 bg-amber-200 rounded-full items-center justify-center">
                                <MaterialCommunityIcons name="star-shooting" size={22} color="#b45309" />
                            </View>
                            <View>
                                <Text className="text-sm text-amber-700 font-bold">Puntos obtenidos</Text>
                                <Text className="text-2xl font-black text-amber-600">
                                    +{resultados.puntosObtenidos} PTS
                                </Text>
                            </View>
                        </View>
                        {resultados.puntosPosibles > 0 && (
                            <Text className="text-xs font-bold text-amber-700/70">
                                de {resultados.puntosPosibles}
                            </Text>
                        )}
                    </View>

                    {resultados.puntosPosibles > 0 && (
                        <View className="mb-4">
                            <View className="h-2.5 rounded-full bg-amber-100 overflow-hidden">
                                <View
                                    className="h-2.5 rounded-full bg-amber-500"
                                    style={{ width: `${Math.min(100, Math.round((resultados.puntosObtenidos / resultados.puntosPosibles) * 100))}%` }}
                                />
                            </View>
                            <Text className="text-xs text-slate-400 text-center mt-1.5">
                                {Math.min(100, Math.round((resultados.puntosObtenidos / resultados.puntosPosibles) * 100))}% del máximo posible
                            </Text>
                        </View>
                    )}

                    <View className="flex-row gap-2">
                        <View className="flex-1 bg-sky-50 border border-sky-100 rounded-2xl p-3 items-center">
                            <MaterialCommunityIcons name="lightbulb-on-outline" size={18} color="#0284c7" />
                            <Text className="text-lg font-black text-sky-700">{resultados.estadisticas.pistasUsadas}</Text>
                            <Text className="text-[10px] font-bold text-sky-600 uppercase">Pistas</Text>
                        </View>
                        <View className="flex-1 bg-red-50 border border-red-100 rounded-2xl p-3 items-center">
                            <Ionicons name="close-circle" size={18} color="#dc2626" />
                            <Text className="text-lg font-black text-red-700">{resultados.estadisticas.intentosFallidos}</Text>
                            <Text className="text-[10px] font-bold text-red-600 uppercase">Fallos</Text>
                        </View>
                        <View className="flex-1 bg-emerald-50 border border-emerald-100 rounded-2xl p-3 items-center">
                            <MaterialCommunityIcons name="star-circle-outline" size={18} color="#059669" />
                            <Text className="text-lg font-black text-emerald-700">{resultados.estadisticas.misionesPerfectas}</Text>
                            <Text className="text-[10px] font-bold text-emerald-600 uppercase">Perfectas</Text>
                        </View>
                    </View>
                </View>

                {/* Multijugador: posición en el ranking del grupo */}
                {salaInfo && (
                    <View className="bg-blue-50 border border-blue-200 rounded-2xl p-4 mb-4">
                        <View className="flex-row items-center">
                            <View className="w-10 h-10 bg-blue-100 rounded-full items-center justify-center">
                                <MaterialCommunityIcons name="podium-gold" size={22} color="#2563eb" />
                            </View>
                            <View className="flex-1 ml-3">
                                <Text className="text-blue-900 font-bold">
                                    Puesto {salaInfo.posicion} de {salaInfo.total} en la sala
                                </Text>
                                <Text className="text-xs text-blue-600 mt-0.5">
                                    {salaInfo.puntos} PTS en el ranking al cerrar tu recorrido · PIN {salaInfo.codigo}
                                </Text>
                                <Text className="text-[10px] text-blue-500 mt-0.5">
                                    El ranking sigue actualizándose en vivo en la sala
                                </Text>
                            </View>
                        </View>
                        <Pressable
                            onPress={() => router.push(`/(visitante)/sala/${salaInfo.id}`)}
                            className="mt-3 bg-blue-600 rounded-xl py-2.5 items-center active:bg-blue-700"
                        >
                            <Text className="text-white font-bold text-sm">Ver la sala del grupo</Text>
                        </Pressable>
                    </View>
                )}

                {/* Insignias de este camino: aviso de nueva, o listado si ya las tenía */}
                {resultados.insigniasNuevas.length > 0 && (
                    <View className="flex-row items-center bg-amber-50 border border-amber-200 rounded-2xl px-4 py-2.5 mb-4">
                        <Ionicons name="medal-outline" size={17} color="#b45309" />
                        <Text className="flex-1 text-amber-800 text-sm ml-3" numberOfLines={2}>
                            ¡Nueva insignia! {resultados.insigniasNuevas.map(i => i.nombre).join(', ')}
                        </Text>
                    </View>
                )}
                {resultados.insigniasNuevas.length === 0 && resultados.insigniasObtenidas.length > 0 && (
                    <View className="flex-row items-center bg-amber-50/60 border border-amber-100 rounded-2xl px-4 py-2.5 mb-4">
                        <Ionicons name="medal" size={17} color="#b45309" />
                        <Text className="flex-1 text-amber-800 text-sm ml-3" numberOfLines={2}>
                            Insignias de este camino: {resultados.insigniasObtenidas.map(i => i.nombre).join(', ')}
                        </Text>
                    </View>
                )}

                {/* Caminos desbloqueados: solo un aviso simple, sin navegación */}
                {resultados.desbloqueados.length > 0 && (
                    <Pressable
                        onPress={() => router.replace(`/(visitante)/caminos/${resultados.desbloqueados[0].id}`)}
                        className="flex-row items-center bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3 mb-6 active:bg-emerald-100"
                    >
                        <MaterialCommunityIcons name="lock-open-variant" size={20} color="#059669" />
                        <Text className="flex-1 text-emerald-800 font-bold ml-3">
                            ¡Desbloqueaste {resultados.desbloqueados.map((camino) => camino.nombre).join(' y ')}! Tocá para jugarlo
                        </Text>
                        <Ionicons name="arrow-forward" size={18} color="#059669" />
                    </Pressable>
                )}

                <Pressable
                    onPress={() => router.replace('/(visitante)/caminos')}
                    className="w-full h-14 bg-blue-600 rounded-2xl items-center justify-center flex-row shadow-sm active:bg-blue-700 mb-3"
                >
                    <Text className="text-white font-bold text-lg mr-2">Explorar otros caminos</Text>
                    <Ionicons name="map-outline" size={20} color="white" />
                </Pressable>

                <Pressable
                    onPress={() => router.replace('/(visitante)/progreso')}
                    className="w-full h-14 bg-white border border-slate-200 rounded-2xl items-center justify-center flex-row active:bg-slate-50"
                >
                    <Text className="text-slate-700 font-bold text-base mr-2">Ver mi perfil</Text>
                    <Ionicons name="person-outline" size={18} color="#334155" />
                </Pressable>
            </ScrollView>
        </View>
        </Zoomable>
    );
}
