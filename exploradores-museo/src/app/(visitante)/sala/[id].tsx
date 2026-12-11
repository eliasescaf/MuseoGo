import { useCallback, useRef, useState, useEffect } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator, Alert, Share } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { API_URL } from '../../../config/api';
import { visitanteFetch } from '../../../utils/visitanteApi';
import { useVisitanteStore } from '../../../store/useVisitanteStore';
import Zoomable from '../../../components/Zoomable';

type Participante = {
    visitanteId: number;
    alias: string;
    esHost: boolean;
    puntos: number;
    misionesCompletadas: number;
    intentosFallidos: number;
    insignias?: string[];
};

type SalaData = {
    id: number;
    codigo: string;
    estado: 'ESPERANDO' | 'EN_JUEGO' | 'FINALIZADA';
    hostId: number;
    camino: { id: number; nombre: string; descripcion?: string; duracion?: number } | null;
    totalMisiones: number;
    participantes: Participante[];
};

export default function SalaScreen() {
    const { id } = useLocalSearchParams();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { id: visitanteId } = useVisitanteStore();
    const scrollRef = useRef(null);

    const [sala, setSala] = useState<SalaData | null>(null);
    const [cargando, setCargando] = useState(true);
    const [procesando, setProcesando] = useState(false);
    const [mostrarQR, setMostrarQR] = useState(false);
    const [caminoCompletado, setCaminoCompletado] = useState(false);

    const cargarSala = useCallback(async () => {
        try {
            const response = await visitanteFetch(`${API_URL}/salas/${id}`);
            if (response.ok) {
                const data = await response.json();
                setSala(data);
                // Si este visitante ya completó el camino, no se le ofrece jugarlo de nuevo:
                // el botón ¡A jugar! se reemplaza por el aviso de completado
                if (visitanteId && data?.camino?.id) {
                    const respAvance = await visitanteFetch(`${API_URL}/visitantes/${visitanteId}/caminos/${data.camino.id}/avance`).catch(() => null);
                    if (respAvance?.ok) {
                        const avance = await respAvance.json();
                        setCaminoCompletado(avance.completado === true);
                    }
                }
            } else {
                setSala(null);
            }
        } catch (error) {
            console.error('Error fetching sala:', error);
        } finally {
            setCargando(false);
        }
    }, [id, visitanteId]);

    // GRP03/GRP04: actualización "en vivo" por polling
    useFocusEffect(
        useCallback(() => {
            cargarSala();
            const intervalo = setInterval(cargarSala, 4000);
            return () => clearInterval(intervalo);
        }, [cargarSala])
    );

    // "Jugar" va directo a la primera misión (sin pasar por el detalle del camino)
    const irAJugar = async () => {
        const caminoIdSala = sala?.camino?.id;
        if (!caminoIdSala) return;
        try {
            const res = await fetch(`${API_URL}/caminos/${caminoIdSala}`);
            if (res.ok) {
                const data = await res.json();
                const ordenadas = [...(data.misiones ?? [])].sort((a: any, b: any) => a.orden - b.orden);
                const primera = ordenadas[0]?.mision;
                if (primera?.id) {
                    router.push(`/(visitante)/mision-activa/${primera.id}?caminoId=${caminoIdSala}&salaId=${sala.id}`);
                    return;
                }
            }
        } catch { /* cae al detalle del camino */ }
        router.push(`/(visitante)/caminos/${caminoIdSala}`);
    };

    const esHost = sala?.hostId === visitanteId;
    const enEspera = sala?.estado === 'ESPERANDO';
    const enJuego = sala?.estado === 'EN_JUEGO';
    const finalizada = sala?.estado === 'FINALIZADA';

    const iniciarPartida = async () => {
        setProcesando(true);
        try {
            const respuesta = await visitanteFetch(`${API_URL}/salas/${id}/iniciar`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ visitanteId })
            });
            if (respuesta.ok) {
                await irAJugar();
            } else {
                const error = await respuesta.json().catch(() => null);
                Alert.alert("Error", error?.error ?? "No se pudo iniciar la partida");
            }
        } catch (error) {
            console.error(error);
        } finally {
            setProcesando(false);
        }
    };

    const finalizarSala = async () => {
        Alert.alert("¿Finalizar la sala?", "Se cierra el grupo y queda el ranking final", [
            { text: "Cancelar", style: "cancel" },
            { text: "Finalizar", onPress: async () => {
                setProcesando(true);
                try {
                    const respuesta = await visitanteFetch(`${API_URL}/salas/${id}/finalizar`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ visitanteId })
                    });
                    if (respuesta.ok) cargarSala();
                } catch (error) {
                    console.error(error);
                } finally {
                    setProcesando(false);
                }
            }}
        ]);
    };

    const abandonar = () => {
        Alert.alert(esHost && enEspera ? "¿Cerrar la sala?" : "¿Abandonar la sala?", undefined, [
            { text: "Cancelar", style: "cancel" },
            { text: esHost && enEspera ? "Cerrar" : "Salir", style: "destructive", onPress: async () => {
                setProcesando(true);
                try {
                    const respuesta = await visitanteFetch(`${API_URL}/salas/${id}/abandonar`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ visitanteId })
                    });
                    if (respuesta.ok) {
                        const resultado = await respuesta.json().catch(() => null);
                        if (!resultado?.salaFinalizada) {
                            router.replace('/(visitante)/caminos');
                        }
                    }
                } catch (error) {
                    console.error(error);
                } finally {
                    setProcesando(false);
                }
            }}
        ]);
    };

    if (cargando) {
        return (
            <View className="flex-1 bg-slate-50 items-center justify-center">
                <ActivityIndicator size="large" color="#2563eb" />
                <Text className="mt-4 font-bold text-slate-500">Buscando tu sala...</Text>
            </View>
        );
    }

    if (!sala) {
        return (
            <View className="flex-1 bg-slate-50 items-center justify-center px-6" style={{ paddingTop: insets.top }}>
                <MaterialCommunityIcons name="door-closed" size={48} color="#94a3b8" />
                <Text className="text-center font-bold text-slate-600 mt-4">Esta sala ya no existe</Text>
                <Pressable
                    onPress={() => router.replace('/(visitante)/caminos')}
                    className="mt-6 bg-blue-600 px-6 py-3 rounded-2xl active:bg-blue-700"
                >
                    <Text className="text-white font-bold">Volver a caminos</Text>
                </Pressable>
            </View>
        );
    }

    const chipEstado = enEspera
        ? { texto: 'ESPERANDO', color: '#0284c7', fondo: 'bg-sky-100' }
        : enJuego
            ? { texto: 'EN JUEGO', color: '#059669', fondo: 'bg-emerald-100' }
            : { texto: 'FINALIZADA', color: '#64748b', fondo: 'bg-slate-200' };

    return (
        <Zoomable scrollRef={scrollRef}>
        <View className="flex-1 bg-slate-50" style={{ paddingTop: insets.top }}>
            {/* Header */}
            <View className="flex-row items-center px-4 py-4 border-b border-slate-100 bg-white">
                <Pressable onPress={finalizada ? () => router.replace('/(visitante)/caminos') : abandonar} disabled={procesando} className="p-2 -ml-2 active:bg-slate-100 rounded-full" accessibilityLabel="Volver">
                    <Ionicons name="chevron-back" size={26} color="#334155" />
                </Pressable>
                <Text className="text-lg font-bold text-slate-800 ml-2">Sala de grupo</Text>
                <View className={`ml-auto px-3 py-1 rounded-full ${chipEstado.fondo}`}>
                    <Text className="text-[10px] font-bold" style={{ color: chipEstado.color }}>{chipEstado.texto}</Text>
                </View>
            </View>

            <ScrollView
                ref={scrollRef}
                contentContainerStyle={{
                    paddingHorizontal: 24,
                    paddingTop: 20,
                    paddingBottom: insets.bottom + 40,
                }}
                showsVerticalScrollIndicator={false}
            >
                {/* Camino + PIN */}
                <View className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm mb-6">
                    <Text className="text-sm font-semibold text-blue-600 uppercase tracking-wider mb-1">
                        Camino del grupo
                    </Text>
                    <Text className="text-xl font-black text-slate-800">
                        {sala.camino?.nombre ?? 'Camino'}
                    </Text>
                    {enEspera && (
                        <View className="items-center mt-5">
                            <Text className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">
                                PIN para unirse
                            </Text>
                            <View className="flex-row gap-2 mt-1">
                                {sala.codigo.split('').map((digito, i) => (
                                    <View key={i} className="w-11 h-12 rounded-xl bg-blue-50 border-2 border-blue-200 items-center justify-center">
                                        <Text className="text-2xl font-black text-blue-700">{digito}</Text>
                                    </View>
                                ))}
                            </View>
                            <Text className="text-xs text-slate-500 mt-2 text-center">
                                Compartí este código con tus compañeros para que entren a la sala
                            </Text>
                            <View className="flex-row gap-3 mt-4">
                                <Pressable
                                    onPress={() => Share.share({ message: `Sumate a mi sala de MuseoGo con el PIN ${sala.codigo}` })}
                                    className="bg-blue-600 px-4 py-2.5 rounded-2xl flex-row items-center active:bg-blue-700"
                                >
                                    <MaterialCommunityIcons name="share-variant" size={16} color="white" />
                                    <Text className="text-white font-bold ml-2">Compartir</Text>
                                </Pressable>
                                <Pressable
                                    onPress={() => setMostrarQR(!mostrarQR)}
                                    className="bg-slate-100 px-4 py-2.5 rounded-2xl flex-row items-center active:bg-slate-200"
                                >
                                    <MaterialCommunityIcons name="qrcode" size={16} color="#334155" />
                                    <Text className="text-slate-700 font-bold ml-2">{mostrarQR ? 'Ocultar QR' : 'Mostrar QR'}</Text>
                                </Pressable>
                            </View>
                            {mostrarQR && (
                                <View className="mt-4 bg-white p-3 rounded-2xl border border-slate-200 items-center">
                                    <QRCode value={sala.codigo} size={140} />
                                    <Text className="text-xs text-slate-500 mt-2">Apuntá la cámara para leer el PIN</Text>
                                </View>
                            )}
                        </View>
                    )}
                    {!enEspera && (
                        <View className="flex-row items-center mt-3">
                            <View className="bg-slate-100 px-2.5 py-1 rounded-md">
                                <Text className="text-[10px] font-bold text-slate-500">PIN {sala.codigo}</Text>
                            </View>
                            <View className="bg-slate-100 px-2.5 py-1 rounded-md ml-2">
                                <Text className="text-[10px] font-bold text-slate-500">{sala.totalMisiones} misiones</Text>
                            </View>
                        </View>
                    )}
                </View>

                {/* Mensajes de estado */}
                {enEspera && (
                    <View className="flex-row items-center bg-sky-50 border border-sky-200 rounded-2xl px-4 py-3 mb-6">
                        <MaterialCommunityIcons name="account-clock" size={20} color="#0284c7" />
                        <Text className="flex-1 text-sky-800 text-sm ml-3">
                            {esHost
                                ? 'Esperando que se unan tus compañeros. Pueden entrar con el PIN.'
                                : 'Listo para empezar. Esperando a que el anfitrión inicie la partida.'}
                        </Text>
                    </View>
                )}
                {finalizada && (
                    <View className="flex-row items-center bg-slate-100 border border-slate-200 rounded-2xl px-4 py-3 mb-6">
                        <MaterialCommunityIcons name="flag-checkered" size={20} color="#64748b" />
                        <Text className="flex-1 text-slate-600 text-sm ml-3">
                            La sala finalizó. El recorrido grupal quedó cerrado.
                        </Text>
                    </View>
                )}

                {/* Botón para jugar (GRP03): el grupo recorre el mismo camino */}
                {enJuego && caminoCompletado && (
                    <View className="flex-row items-center bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3 mb-6">
                        <MaterialCommunityIcons name="check-decagram-outline" size={20} color="#059669" />
                        <Text className="flex-1 text-emerald-800 font-bold ml-3">
                            Ya completaste este camino. Esperá a que el anfitrión finalice la sala o volvé cuando quieras.
                        </Text>
                    </View>
                )}
                {enJuego && !caminoCompletado && (
                    <Pressable
                        onPress={irAJugar}
                        className="w-full h-14 bg-blue-600 rounded-2xl items-center justify-center flex-row shadow-sm active:bg-blue-700 mb-6"
                    >
                        <MaterialCommunityIcons name="play-circle" size={22} color="white" />
                        <Text className="text-white font-bold text-lg ml-2">
                            ¡A jugar!
                        </Text>
                    </Pressable>
                )}

                {/* GRP04: controles del anfitrión */}
                {esHost && enEspera && (
                    <Pressable
                        onPress={iniciarPartida}
                        disabled={procesando}
                        className="w-full h-14 bg-emerald-600 rounded-2xl items-center justify-center flex-row shadow-sm active:bg-emerald-700 mb-6"
                    >
                        <MaterialCommunityIcons name="rocket-launch" size={20} color="white" />
                        <Text className="text-white font-bold text-lg ml-2">Iniciar partida</Text>
                    </Pressable>
                )}
                {esHost && enJuego && (
                    <Pressable
                        onPress={finalizarSala}
                        disabled={procesando}
                        className="w-full h-12 bg-slate-200 rounded-2xl items-center justify-center flex-row active:bg-slate-300 mb-6"
                    >
                        <MaterialCommunityIcons name="flag-checkered" size={18} color="#334155" />
                        <Text className="text-slate-700 font-bold ml-2">Finalizar sala</Text>
                    </Pressable>
                )}

                {/* GRP03: ranking en vivo */}
                <Text className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-3">
                    {finalizada ? 'Resultado final' : 'Progreso del grupo'}
                </Text>
                <View className="gap-2">
                    {sala.participantes.map((p, index) => {
                        const soyYo = p.visitanteId === visitanteId;
                        return (
                            <View
                                key={p.visitanteId}
                                className={`flex-row items-center rounded-2xl p-3 border ${
                                    soyYo ? 'bg-blue-50 border-blue-200' : 'bg-white border-slate-200'
                                }`}
                            >
                                <View
                                    className="w-7 h-7 rounded-full items-center justify-center mr-2"
                                    style={finalizada && index < 3 ? { backgroundColor: ['#F59E0B', '#94A3B8', '#B45309'][index] } : undefined}
                                >
                                    <Text className={`text-xs font-black ${finalizada && index < 3 ? 'text-white' : 'text-slate-600'}`}>{index + 1}</Text>
                                </View>
                                <View
                                    className="w-9 h-9 rounded-full items-center justify-center mr-3"
                                    style={{ backgroundColor: ['#2563eb', '#059669', '#d97706', '#7c3aed', '#db2777'][p.visitanteId % 5] }}
                                >
                                    <Text className="text-white font-black text-sm">{p.alias.charAt(0).toUpperCase()}</Text>
                                </View>
                                <View className="flex-1">
                                    <View className="flex-row items-center">
                                        <Text className="font-bold text-slate-800">{p.alias}</Text>
                                        {finalizada && index === 0 && (
                                            <MaterialCommunityIcons name="trophy" size={14} color="#d97706" />
                                        )}
                                        {p.esHost && (
                                            <MaterialCommunityIcons name="crown" size={13} color="#d97706" />
                                        )}
                                        {soyYo && (
                                            <Text className="text-[10px] font-bold text-blue-600 ml-2">(vos)</Text>
                                        )}
                                    </View>
                                    <Text className="text-[11px] text-slate-500">
                                        {p.misionesCompletadas}/{sala.totalMisiones} misiones
                                    </Text>
                                    {p.insignias && p.insignias.length > 0 && (
                                        <View className="flex-row flex-wrap gap-1.5 mt-1.5">
                                            {p.insignias.map((nombre) => (
                                                <View key={nombre} className="flex-row items-center bg-amber-100 px-2 py-0.5 rounded-full">
                                                    <MaterialCommunityIcons name="medal" size={11} color="#b45309" />
                                                    <Text className="text-[10px] font-bold text-amber-800 ml-1">
                                                        {nombre}
                                                    </Text>
                                                </View>
                                            ))}
                                        </View>
                                    )}
                                </View>
                                <View className="bg-amber-100 px-2.5 py-1 rounded-lg">
                                    <Text className="text-xs font-black text-amber-700">{p.puntos} PTS</Text>
                                </View>
                            </View>
                        );
                    })}
                </View>

                {!esHost && !finalizada && (
                    <Pressable onPress={abandonar} className="mt-8 items-center active:opacity-70">
                        <Text className="text-sm font-bold text-rose-600">Abandonar la sala</Text>
                    </Pressable>
                )}
            </ScrollView>
        </View>
        </Zoomable>
    );
}
