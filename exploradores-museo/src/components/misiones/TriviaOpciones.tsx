import { useState, useEffect } from 'react';
import { View, Text, Pressable, ActivityIndicator } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { API_URL } from '../../config/api';
import { visitanteFetch } from '../../utils/visitanteApi';
import type { ResultadoMision } from '../../types/mision';

export default function TriviaOpciones({ mision, onEvaluar, usoPista = false, onUsarPista, caminoId, salaId }: { mision: any, onEvaluar: (resultado: ResultadoMision) => void, usoPista?: boolean, onUsarPista?: () => void, caminoId?: string | number | string[], salaId?: string | number | string[] }) {
    const insets = useSafeAreaInsets();

    const [opciones, setOpciones] = useState<string[]>([]);
    const [seleccionada, setSeleccionada] = useState<string | null>(null);
    const [evaluando, setEvaluando] = useState(false);
    const [intento, setIntento] = useState(1);
    const [mensajeError, setMensajeError] = useState<string | null>(null);
    const [pistaLocal, setPistaLocal] = useState(false);

    const usoPistaEfectivo = usoPista || pistaLocal;

    useEffect(() => {
        if (mision.opciones) {
            const parsedOptions = typeof mision.opciones === 'string'
                ? JSON.parse(mision.opciones)
                : mision.opciones;

            const validOptions = parsedOptions.filter((o: string) => o && o.trim() !== '');

            const mezcladas = [...validOptions].sort(() => Math.random() - 0.5);
            setOpciones(mezcladas);
        }
    }, [mision.opciones]);

    const enviarRespuesta = async () => {
        if (!seleccionada || evaluando) return;
        setEvaluando(true);
        setMensajeError(null);

        try {
            const response = await visitanteFetch(`${API_URL}/ia/evaluar`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    misionId: mision.id,
                    ...(caminoId ? { caminoId: Number(caminoId) } : {}),
                    ...(salaId ? { salaId: Number(salaId) } : {}),
                    respuesta: seleccionada,
                    usoPista: usoPistaEfectivo
                })
            });

            const data = await response.json().catch(() => null);

            if (response.ok && data) {
                const puntos = data.puntos ?? Math.round(((mision.puntos ?? 0) * (data.puntaje ?? 0)) / 100 * (data.usoPista ? 0.7 : 1));

                if (data.correcto) {
                    setTimeout(() => {
                        onEvaluar({
                            estado: 'CORRECTO',
                            puntos,
                            feedback: data.feedback,
                        });
                    }, 800);
                } else if (intento < 2) {
                    // Segundo intento (vale la mitad): no se cierra la misión ni se revela la respuesta
                    setIntento(2);
                    setSeleccionada(null);
                    setMensajeError(data.feedback || '¡Casi! Esa no es. Tenés un intento más, que vale la mitad de los puntos.');
                    setEvaluando(false);
                } else {
                    setTimeout(() => {
                        onEvaluar({
                            estado: 'INCORRECTO',
                            puntos,
                            feedback: data.feedback,
                        });
                    }, 800);
                }
            } else {
                console.error("Error validando trivia:", data?.error);
                setMensajeError(response.status === 429
                    ? 'El Curador está descansando un momento. Probá de nuevo en un minuto.'
                    : 'No pudimos verificar tu respuesta. Revisá la conexión e intentá de nuevo.');
                setEvaluando(false);
            }
        } catch (error) {
            console.error("Error de red:", error);
            setMensajeError('No pudimos verificar tu respuesta. Revisá la conexión e intentá de nuevo.');
            setEvaluando(false);
        }
    };

    const pedirPistaTrasError = () => {
        setPistaLocal(true);
        onUsarPista?.();
    };

    return (
        <View className="flex-1 px-2" style={{ paddingBottom: insets.bottom }}>
            <View className="items-center mt-4 mb-6">
                <View className="bg-blue-100 px-4 py-1.5 rounded-full flex-row items-center">
                    <MaterialCommunityIcons name="format-list-checks" size={16} color="#1d4ed8" />
                    <Text className="text-xs font-bold text-blue-700 uppercase tracking-widest ml-1">
                        Seleccioná una opción
                    </Text>
                </View>
                <Text className="text-xs text-slate-400 mt-2">
                    {intento === 1 ? 'Intento 1 de 2 · si fallás, el segundo vale la mitad' : 'Intento 2 de 2 · vale la mitad de los puntos'}
                </Text>
            </View>

            {mensajeError && (
                <View className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 mb-4">
                    <Text className="text-amber-800 font-semibold text-center">{mensajeError}</Text>
                    {intento >= 2 && mision.pista && !usoPistaEfectivo && (
                        <Pressable onPress={pedirPistaTrasError} className="mt-2 items-center">
                            <Text className="text-sky-700 font-bold">Ver pista (−30% sobre lo que queda)</Text>
                        </Pressable>
                    )}
                </View>
            )}

            <View className="gap-3 mb-8">
                {opciones.map((opcion, index) => {
                    const esSeleccionada = seleccionada === opcion;

                    return (
                        <Pressable
                            key={index}
                            onPress={() => setSeleccionada(opcion)}
                            disabled={evaluando}
                            className={`p-4 rounded-2xl border-2 flex-row items-center justify-between transition-colors ${
                                esSeleccionada
                                    ? 'bg-blue-50 border-blue-500'
                                    : 'bg-white border-slate-200 active:bg-slate-50'
                            }`}
                        >
                            <View className="flex-row items-center flex-1 mr-4">
                                <View className={`w-7 h-7 rounded-full items-center justify-center mr-3 ${esSeleccionada ? 'bg-blue-600' : 'bg-slate-100'}`}>
                                    <Text className={`text-xs font-black ${esSeleccionada ? 'text-white' : 'text-slate-500'}`}>
                                        {String.fromCharCode(65 + index)}
                                    </Text>
                                </View>
                                <Text className={`text-base font-medium flex-1 ${
                                    esSeleccionada ? 'text-blue-900 font-bold' : 'text-slate-700'
                                }`}>
                                    {opcion}
                                </Text>
                            </View>

                            <View className={`w-6 h-6 rounded-full border-2 items-center justify-center ${
                                esSeleccionada ? 'border-blue-500' : 'border-slate-300'
                            }`}>
                                {esSeleccionada && <View className="w-3 h-3 rounded-full bg-blue-500" />}
                            </View>
                        </Pressable>
                    );
                })}
            </View>

            <Pressable
                onPress={enviarRespuesta}
                disabled={!seleccionada || evaluando}
                className={`w-full h-14 rounded-2xl items-center justify-center flex-row shadow-sm mt-auto mb-6 ${
                    !seleccionada || evaluando ? 'bg-slate-300' : 'bg-blue-600 active:bg-blue-700'
                }`}
            >
                {evaluando ? (
                    <ActivityIndicator color="white" />
                ) : (
                    <>
                        <Text className="text-white font-bold text-lg mr-2">Confirmar Respuesta</Text>
                        <Ionicons name="checkmark-circle" size={20} color="white" />
                    </>
                )}
            </Pressable>
        </View>
    );
}
