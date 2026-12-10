import { useState, useEffect, useRef, type ComponentRef } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, Keyboard, Platform, ActivityIndicator } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useVisitanteStore } from '../../store/useVisitanteStore';
import { API_URL } from '../../config/api';
import { visitanteFetch } from '../../utils/visitanteApi';
import type { ResultadoMision } from '../../types/mision';

interface Mensaje {
    id: string;
    emisor: 'ai' | 'user';
    texto: string;
}

export default function RespuestaIA({ mision, onEvaluar, usoPista = false, caminoId, salaId }: { mision: any, onEvaluar: (resultado: ResultadoMision) => void, usoPista?: boolean, caminoId?: string | number | string[], salaId?: string | number | string[] }) {
    
    const { alias } = useVisitanteStore();
    const insets = useSafeAreaInsets();
    
    const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);
    
    const [mensajes, setMensajes] = useState<Mensaje[]>([]);
    const [input, setInput] = useState('');
    const [evaluando, setEvaluando] = useState(false);
    const [evaluado, setEvaluado] = useState(false);
    // Tras una evaluación mejorable (parcial/incorrecta con intentos restantes)
    // la devolución queda visible y la persona decide mejorarla o quedarse
    const [puedeMejorar, setPuedeMejorar] = useState(false);
    const [ultimoResultado, setUltimoResultado] = useState<ResultadoMision | null>(null);
    // Teclado abierto: con él arriba, el padding del KeyboardAvoidingView ya
    // cubre la barra de navegación del sistema, así que el inset extra acá
    // se sumaba doble y quedaba una franja blanca grande bajo el input.
    const [tecladoAbierto, setTecladoAbierto] = useState(false);

    useEffect(() => {
        const mostrar = Keyboard.addListener(
            Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
            () => setTecladoAbierto(true)
        );
        const ocultar = Keyboard.addListener(
            Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
            () => setTecladoAbierto(false)
        );
        return () => { mostrar.remove(); ocultar.remove(); };
    }, []);

    useEffect(() => {
        setMensajes([{
            id: '1',
            emisor: 'ai',
            texto: `¡Hola ${alias}! Soy el Curador IA del museo. ${mision.descripcion}\n\nTenés 2 intentos: si tu respuesta queda incompleta, vas a poder mejorarla con mi devolución a la vista.`
        }]);
    }, [mision, alias]);

    const enviarRespuesta = async () => {
        if (!input.trim() || evaluando || evaluado) return;

        const textoUsuario = input.trim();
        const nuevoMensaje: Mensaje = {
            id: Date.now().toString(),
            emisor: 'user',
            texto: textoUsuario
        };

        setMensajes(prev => [...prev, nuevoMensaje]);
        setInput('');
        setEvaluando(true);

        // Si la evaluación no llega (sin wifi, 429, 5xx), el intento NO se consumió:
        // el texto vuelve al cuadro para reenviar y, si veníamos de una respuesta
        // evaluada, reaparecen los botones de mejorar/quedarse con el puntaje previo.
        const alFallar = (textoAi: string) => {
            setMensajes(prev => [...prev, {
                id: (Date.now() + 1).toString(),
                emisor: 'ai',
                texto: textoAi
            }]);
            setInput(textoUsuario);
            if (ultimoResultado) setPuedeMejorar(true);
        };

        // Timeout propio de la app (~20 s): si el servidor/IA no responde,
        // se corta y el texto queda en el cuadro para reenviar (alFallar)
        const controladorTimeout = new AbortController();
        const timerTimeout = setTimeout(() => controladorTimeout.abort(), 20000);
        try {
            const response = await visitanteFetch(`${API_URL}/ia/evaluar`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    misionId: mision.id,
                    ...(caminoId ? { caminoId: Number(caminoId) } : {}),
                    ...(salaId ? { salaId: Number(salaId) } : {}),
                    respuesta: textoUsuario,
                    usoPista
                }),
                signal: controladorTimeout.signal,
            });
            clearTimeout(timerTimeout);

            const data = await response.json().catch(() => null);

            if (response.ok && data) {
                const puntos = data.puntos ?? Math.round(((mision.puntos ?? 0) * (data.puntaje ?? 0)) / 100 * (data.usoPista ? 0.7 : 1));
                const resultado: ResultadoMision = {
                    estado: data.estado ?? (data.puntaje >= 100 ? 'CORRECTO' : data.puntaje > 0 ? 'PARCIAL' : 'INCORRECTO'),
                    puntos,
                    feedback: data.feedback,
                };

                setMensajes(prev => [...prev, {
                    id: (Date.now() + 1).toString(),
                    emisor: 'ai',
                    texto: data.feedback || (data.correcto ? '¡Excelente deducción!' : 'Mmm, no es exactamente lo que buscaba.')
                }]);

                const esUltimoIntento = (data.intentoNumero ?? 1) >= 2;
                // Aunque el servidor la considere correcta (>= umbral), si falta
                // algo (puntaje < 90) se ofrece mejorarla con la devolución a la vista
                const esExcelente = (data.puntaje ?? 0) >= 90;
                if (esExcelente || esUltimoIntento) {
                    setEvaluado(true);
                    setTimeout(() => onEvaluar(resultado), 1500);
                } else {
                    // Devolución visible: la persona decide mejorar o quedarse con estos puntos
                    setUltimoResultado(resultado);
                    setPuedeMejorar(true);
                }
            } else if (data?.intentosAgotados) {
                // El servidor ya no acepta más intentos en esta misión: cerrar con
                // lo último evaluado (o en cero) en vez de invitar a reenviar en loop
                setMensajes(prev => [...prev, {
                    id: (Date.now() + 1).toString(),
                    emisor: 'ai',
                    texto: 'Ya agotaste tus intentos en esta misión.'
                }]);
                setEvaluado(true);
                const cierre = ultimoResultado ?? { estado: 'INCORRECTO' as const, puntos: 0, feedback: 'Ya agotaste tus intentos en esta misión.' };
                setTimeout(() => onEvaluar(cierre), 1200);
            } else {
                alFallar(response.status === 429
                    ? 'Estoy descansando un momento (límite de consultas). Tu respuesta quedó en el cuadro: reenviá en un minuto.'
                    : `${data?.error || 'No pudimos verificar tu respuesta.'} Tu respuesta quedó en el cuadro: revisá la conexión y reenviá.`);
            }
        } catch (error) {
            console.error("Error consultando a la IA:", error);
            const esTimeout = error instanceof Error && error.name === 'AbortError';
            alFallar(esTimeout
                ? 'El Curador está tardando mucho en responder. Tu respuesta quedó en el cuadro: probá de nuevo en un momento.'
                : 'No pudimos verificar tu respuesta. Tu respuesta quedó en el cuadro: revisá la conexión y reenviá.');
        } finally {
            clearTimeout(timerTimeout);
            setEvaluando(false);
        }
    };
    
    return (
        // El teclado lo maneja el KeyboardAvoidingView de la pantalla de misión
        // (mision-activa); un segundo anidado acá lo doble-ajustaba y tapaba
        // el input en Android.
        <View className="flex-1">
            <ScrollView 
                ref={scrollViewRef}
                className="flex-1 px-4 py-4"
                contentContainerStyle={{ flexGrow: 1, paddingBottom: 20 }}
                onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
            >
                <View className="items-center mb-6">
                    <View className="bg-slate-200 px-4 py-1.5 rounded-full">
                        <Text className="text-xs font-bold text-slate-500 uppercase tracking-widest">
                            Charla con el Curador
                        </Text>
                    </View>
                </View>

                {mensajes.map((msg) => (
                    <View 
                        key={msg.id} 
                        className={`mb-4 flex-row ${msg.emisor === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                        {msg.emisor === 'ai' && (
                            <View className="w-8 h-8 rounded-full bg-blue-100 items-center justify-center mr-2 mt-1">
                                <MaterialCommunityIcons name="robot" size={18} color="#2563eb" />
                            </View>
                        )}
                        
                        <View 
                            className={`px-4 py-3 max-w-[80%] rounded-2xl ${
                                msg.emisor === 'user' 
                                    ? 'bg-blue-600 rounded-tr-sm' 
                                    : 'bg-white border border-slate-200 rounded-tl-sm shadow-sm'
                            }`}
                        >
                            <Text className={`text-base ${msg.emisor === 'user' ? 'text-white' : 'text-slate-700'}`}>
                                {msg.texto}
                            </Text>
                        </View>
                    </View>
                ))}

                {puedeMejorar && ultimoResultado && !evaluando && (
                    <View className="flex-row gap-3 mb-4 px-1">
                        <Pressable
                            onPress={() => setPuedeMejorar(false)}
                            className="flex-1 h-12 bg-slate-800 rounded-2xl items-center justify-center active:bg-slate-700"
                        >
                            <Text className="text-white font-bold">Mejorar mi respuesta</Text>
                        </Pressable>
                        <Pressable
                            onPress={() => { setPuedeMejorar(false); setEvaluado(true); onEvaluar(ultimoResultado); }}
                            className="flex-1 h-12 bg-white border border-slate-300 rounded-2xl items-center justify-center active:bg-slate-50"
                        >
                            <Text className="text-slate-700 font-bold">Quedarme con {ultimoResultado.puntos} pts</Text>
                        </Pressable>
                    </View>
                )}

                {evaluando && (
                    <View className="flex-row justify-start mb-4">
                        <View className="w-8 h-8 rounded-full bg-blue-100 items-center justify-center mr-2">
                            <MaterialCommunityIcons name="robot" size={18} color="#2563eb" />
                        </View>
                        <View className="bg-white border border-slate-200 px-4 py-3 rounded-2xl rounded-tl-sm shadow-sm flex-row items-center gap-2">
                            <ActivityIndicator size="small" color="#94a3b8" />
                            <Text className="text-slate-500 text-sm italic">El curador está evaluando...</Text>
                        </View>
                    </View>
                )}
            </ScrollView>

            <View
                className="px-4 pt-4 bg-white border-t border-slate-200 flex-row items-end"
                style={{ paddingBottom: tecladoAbierto ? 10 : insets.bottom + 16 }}
            >
                <TextInput
                    value={input}
                    onChangeText={setInput}
                    placeholder={evaluado ? 'Respuesta enviada' : 'Escribí tu respuesta acá...'}
                    multiline
                    maxLength={300}
                    editable={!evaluando && !evaluado}
                    className="flex-1 bg-slate-50 border border-slate-200 rounded-2xl px-4 py-3 text-base text-slate-800 max-h-32"
                />
                <Pressable 
                    onPress={enviarRespuesta}
                    disabled={!input.trim() || evaluando || evaluado}
                    className={`w-12 h-12 rounded-full items-center justify-center ml-3 ${
                        !input.trim() || evaluando || evaluado ? 'bg-slate-200' : 'bg-blue-600 active:bg-blue-700'
                    }`}
                >
                    <Ionicons name="send" size={20} color={!input.trim() || evaluando || evaluado ? '#94a3b8' : 'white'} style={{ marginLeft: 4 }} />
                </Pressable>
            </View>
        </View>
    );
}