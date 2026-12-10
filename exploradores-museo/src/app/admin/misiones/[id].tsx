import { useLocalSearchParams, useRouter } from "expo-router";
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { Pressable, ScrollView, Text, TextInput, View, Alert, ActivityIndicator, LogBox, Switch, Modal, FlatList, BackHandler } from "react-native";
import { useState, useEffect, useRef } from "react";
import { Button } from "../../../components/ui/button";
import { API_URL } from "../../../config/api";
import { adminFetch } from "../../../utils/adminApi";
import Zoomable from "../../../components/Zoomable";
import { useSafeAreaInsets } from "react-native-safe-area-context";

LogBox.ignoreLogs([
  'findNodeHandle is deprecated in StrictMode',
  'Warning: findNodeHandle is deprecated'
]);

const TIPOS_MISION = [
    { id: "QR_OBJETO", titulo: "Encontrar Objeto", icono: "qrcode-scan", color: "bg-blue-500" },
    { id: "TRIVIA", titulo: "Trivia múltiple", icono: "format-list-checks", color: "bg-blue-500" },
    { id: "EXPLICACION", titulo: "Respuesta abierta", icono: "text-box-edit-outline", color: "bg-amber-500" }
];

export default function DetalleMisionScreen(){
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const {id} = useLocalSearchParams();
    const scrollRef = useRef(null);

    const [cargando, setCargando] = useState(true);
    const [procesando, setProcesando] = useState(false);
    
    const [titulo, setTitulo] = useState("");
    const [descripcion, setDescripcion] = useState("");
    const [activo, setActivo] = useState(true);
    const [tipoSeleccionado, setTipoSeleccionado] = useState<string | null>(null);
    const [puntos, setPuntos] = useState("10"); 
    
    const [opcionA, setOpcionA] = useState("");
    const [opcionB, setOpcionB] = useState("");
    const [opcionC, setOpcionC] = useState("");
    const [respuestaEsperada, setRespuestaEsperada] = useState("");
    const [pista, setPista] = useState("");
    const [objetoId, setObjetoId] = useState<number | null>(null);

    const [objetos, setObjetos] = useState([]);
    const [modalVisible, setModalVisible] = useState(false);
    const [nombreObjeto, setNombreObjeto] = useState("");
    const [cargandoObjetos, setCargandoObjetos] = useState(false);

    useEffect(() => {
        const backHandler = BackHandler.addEventListener(
            'hardwareBackPress',
            () => {
                router.replace("/admin/misiones");
                return true;
            }
        );
        return () => backHandler.remove();
    }, [router]);

    useEffect(() => {
        const cargarMision = async () => {
            try {
                // Ruta protegida: incluye respuestaCorrecta solo para el panel (con JWT)
                const respuesta = await adminFetch(`${API_URL}/misiones/${id}/admin`);
                if (respuesta.ok) {
                    const mision = await respuesta.json();
                    
                    const tipoMision = mision.tipo === "ACERTIJO" ? "EXPLICACION" : mision.tipo;
                    setTitulo(mision.titulo || "");
                    setDescripcion(mision.descripcion || "");
                    setTipoSeleccionado(tipoMision || null);
                    setActivo(mision.activo);
                    setPuntos(mision.puntos ? mision.puntos.toString() : "10");
                    setObjetoId(mision.objetoId || null);
                    setNombreObjeto(mision.objeto?.nombre || "");
                    setPista(mision.pista || "");

                    if (mision.tipo === "TRIVIA" && mision.opciones) {
                        const arrayOpciones = typeof mision.opciones === 'string' ? JSON.parse(mision.opciones) : mision.opciones;
                        setOpcionA(arrayOpciones[0] || "");
                        setOpcionB(arrayOpciones[1] || "");
                        setOpcionC(arrayOpciones[2] || "");
                    } else if (mision.tipo === "EXPLICACION" || mision.tipo === "ACERTIJO") {
                        setRespuestaEsperada(mision.respuestaCorrecta || "");
                    }
                    
                } else {
                    Alert.alert("Error", "No se pudo cargar la misión");
                    router.replace("/admin/misiones");
                }
            } catch (error) {
                console.error(error);
                Alert.alert("Error", "No se pudo conectar con el servidor");
            } finally {
                setCargando(false);
            }
        };
        cargarMision();
    }, [id]);
    
    const editarMision = async () => {
        if (!titulo.trim() || !tipoSeleccionado) {
            Alert.alert("Error", "El título y el tipo no pueden estar vacíos");
            return;
        }
        if (tipoSeleccionado === "QR_OBJETO" && !objetoId) {
            Alert.alert("Error", "Debes seleccionar un objeto del museo para este tipo de misión");
            return;
        }
        if (tipoSeleccionado === "EXPLICACION" && !respuestaEsperada.trim()) {
            Alert.alert("Error", "La respuesta esperada no puede estar vacía");
            return;
        }
        if (tipoSeleccionado === "TRIVIA" && (!opcionA.trim() || !opcionB.trim() || !opcionC.trim())) {
            Alert.alert("Error", "Las tres opciones de la trivia son obligatorias (la A es la correcta)");
            return;
        }
        const puntosNum = parseInt(puntos);
        if (!Number.isInteger(puntosNum) || puntosNum <= 0) {
            Alert.alert("Puntos no válidos", "Los puntos tienen que ser un entero mayor que 0.");
            return;
        }

        setProcesando(true);

        const payload: any = {
            titulo,
            descripcion,
            tipo: tipoSeleccionado,
            puntos: puntosNum,
            objetoId,
            pista: pista.trim() || null,
            activo
        };

        if (tipoSeleccionado === "TRIVIA") {
            payload.opciones = [opcionA, opcionB, opcionC];
            payload.respuestaCorrecta = opcionA;
        } else if (tipoSeleccionado === "EXPLICACION") {
            payload.respuestaCorrecta = respuestaEsperada.trim();
        }

        try {
            const respuesta = await adminFetch(`${API_URL}/misiones/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });

            if (respuesta.ok) {
                Alert.alert("¡Listo!", "La misión fue actualizada correctamente");
                router.replace("/admin/misiones");
            } else {
                Alert.alert("Error", "Hubo un error al actualizar la misión");
            }
        } catch (error) {
            console.error(error);
            Alert.alert("Error", "No se pudo conectar con el servidor");
        } finally {
            setProcesando(false);
        }
    };

    const confirmarEliminar = () => {
        Alert.alert("¿Eliminar misión?", "Esta acción borrará la misión permanentemente.", [
            { text: "Cancelar", style: "cancel" },
            { 
                text: "Eliminar", 
                style: "destructive", 
                onPress: async () => {
                    setProcesando(true);
                    try {
                        const respuesta = await adminFetch(`${API_URL}/misiones/${id}`, {
                            method: 'DELETE'
                        });

                        if (respuesta.ok) {
                            Alert.alert("¡Listo!", "La misión fue eliminada");
                            router.replace("/admin/misiones");
                        } else {
                            Alert.alert("Error", "Hubo un problema al eliminar la misión");
                        }
                    } catch (error) {
                        console.error(error);
                        Alert.alert("Error", "Fallo de conexión");
                    } finally {
                        setProcesando(false);
                    }
                }
            }
        ]);
    };

    if (cargando) {
        return (
            <View className="flex-1 bg-slate-50 items-center justify-center">
                <ActivityIndicator size="large" color="#3B82F6" />
                <Text className="mt-4 font-medium text-slate-500">Cargando misión...</Text>
            </View>
        );
    }

    const abrirModalObjetos = async () => {
        setModalVisible(true);
        setCargandoObjetos(true);
        try {
            const respuesta = await fetch(`${API_URL}/objetos`);
            if (respuesta.ok) {
                const data = await respuesta.json();
                setObjetos(data);
            } else {
                Alert.alert("Error", "No se pudieron cargar los objetos");
            }
        } catch (error) {
            console.error("Error al cargar objetos:", error);
        } finally {
            setCargandoObjetos(false);
        }
    };

    return (
        <Zoomable scrollRef={scrollRef}>
        <View className="flex-1 bg-slate-50" style={{ paddingTop: insets.top }}>
            
            <View className="flex-row items-center justify-between px-4 py-4 border-b border-slate-100 bg-white">
                <View className="flex-row items-center">
                    <Pressable onPress={() => router.replace("/admin/misiones")} className="p-2 -ml-2 active:bg-slate-100 rounded-full">
                        <Ionicons name="arrow-back" size={24} color="#334155" />
                    </Pressable>
                    <Text className="text-lg font-bold text-slate-800 ml-2">Editar Misión</Text>
                </View>
            </View>

            <ScrollView ref={scrollRef} className="flex-1 px-6 pt-6" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
                
                <View className="flex-row items-center justify-between bg-white p-4 rounded-2xl border border-slate-200 mb-6">
                    <View>
                        <Text className="text-base font-bold text-slate-800">Misión Activa</Text>
                        <Text className="text-xs text-slate-500 mt-0.5">Visibilidad en los recorridos</Text>
                    </View>
                    <Switch
                        value={activo}
                        onValueChange={setActivo}
                        trackColor={{ false: "#cbd5e1", true: "#3b82f6" }}
                        thumbColor={"#ffffff"}
                    />
                </View>

                <View className="mb-6">
                    <Text className="text-sm font-bold text-slate-700 mb-2 ml-1">Tipo de Reto (No editable)</Text>
                    <View className="flex-row items-center p-4 rounded-2xl border border-slate-200 bg-slate-100 opacity-80">
                        {TIPOS_MISION.map(t => t.id === tipoSeleccionado && (
                            <View key={t.id} className="flex-row items-center">
                                <View className={`h-10 w-10 rounded-xl items-center justify-center ${t.color}`}>
                                    <MaterialCommunityIcons name={t.icono as any} size={20} color="white" />
                                </View>
                                <Text className="ml-3 text-base font-bold text-slate-700">{t.titulo}</Text>
                            </View>
                        ))}
                    </View>
                </View>

                <View className="mb-6">
                    <Text className="text-sm font-bold text-slate-700 mb-2 ml-1">Título de la misión</Text>
                    <TextInput value={titulo} onChangeText={setTitulo} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base text-slate-800 mb-4" />
                    <Text className="text-xs text-slate-400 mt-1 ml-1">
                        Escribí el título corto con el que se va a ver la misión.
                    </Text>
                    <View className="h-3" />
                    <Text className="text-sm font-bold text-slate-700 mb-2 ml-1">
                        {tipoSeleccionado === "EXPLICACION" ? "Consigna para el visitante" : "Descripción"}
                    </Text>
                    <TextInput
                        value={descripcion}
                        onChangeText={setDescripcion}
                        placeholder={tipoSeleccionado === "EXPLICACION" ? "Ej: Explicá con tus palabras por qué esta pieza es importante." : "Explicá de qué trata la misión..."}
                        multiline
                        numberOfLines={3}
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base text-slate-800 mb-4"
                        style={{ minHeight: 80, textAlignVertical: 'top' }}
                    />
                    <Text className="text-xs text-slate-400 mt-1 ml-1">
                        {tipoSeleccionado === "EXPLICACION"
                            ? "Escribí lo que le vas a pedir que explique al visitante."
                            : "Escribí de qué trata la misión (puede quedar vacía)."}
                    </Text>
                    <View className="h-3" />

                    <Text className="text-sm font-bold text-slate-700 mb-2 ml-1">Puntos de recompensa</Text>
                    <TextInput value={puntos} onChangeText={setPuntos} keyboardType="numeric" className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base text-slate-800" />
                    {puntos && (!Number.isInteger(parseInt(puntos)) || parseInt(puntos) <= 0) ? (
                        <Text className="text-xs text-red-500 font-bold mt-1 ml-1">Tiene que ser mayor que 0</Text>
                    ) : (
                        <Text className="text-xs text-slate-400 mt-1 ml-1">
                            Escribí cuántos puntos gana el visitante al completarla (solo el número).
                        </Text>
                    )}

                    <Text className="text-sm font-bold text-slate-700 mb-2 ml-1 mt-4">Pista (opcional)</Text>
                    <TextInput
                        value={pista}
                        onChangeText={setPista}
                        placeholder="Ej: Fijate en los materiales del objeto y en cómo se usaba..."
                        multiline
                        numberOfLines={3}
                        className="w-full rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-base text-slate-800"
                        style={{ minHeight: 80, textAlignVertical: 'top' }}
                    />
                    <Text className="text-xs text-slate-500 mt-2 ml-1">
                        Si el visitante la usa, gana 30% menos puntos en esta misión.
                    </Text>
                </View>

                <View className="pt-6 border-t border-slate-200">
                    <Text className="text-base font-bold text-slate-800 mb-4">Detalles del Reto</Text>

                    {(tipoSeleccionado === "QR_OBJETO" || tipoSeleccionado === "EXPLICACION") && (
                        <Pressable 
                            onPress={abrirModalObjetos}
                            className="bg-blue-50 p-4 rounded-2xl border border-blue-200 items-center justify-center py-6 border-dashed active:bg-blue-100"
                        >
                            <MaterialCommunityIcons name={tipoSeleccionado === "EXPLICACION" ? "cube-outline" : "cube-scan"} size={32} color="#3b82f6" />
                            <Text className="text-blue-700 font-bold mt-2 text-center">
                                {objetoId 
                                    ? `Objeto vinculado: ${nombreObjeto ? `${nombreObjeto}` : ''}` 
                                    : tipoSeleccionado === "EXPLICACION"
                                        ? "Tocar para vincular la pieza (opcional)"
                                        : "Tocar para cambiar el Objeto del museo"}
                            </Text>
                        </Pressable>
                    )}

                    {tipoSeleccionado === "TRIVIA" && (
                        <View className="gap-3">
                            <View>
                                <TextInput value={opcionA} onChangeText={setOpcionA} placeholder="Opción A (Correcta)" className="w-full rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-base" />
                                <Text className="text-xs text-slate-400 mt-1 ml-1">
                                    Escribí la respuesta correcta de la trivia acá.
                                </Text>
                            </View>
                            <View>
                                <TextInput value={opcionB} onChangeText={setOpcionB} placeholder="Opción B (Falsa)" className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base" />
                                <Text className="text-xs text-slate-400 mt-1 ml-1">
                                    Escribí una respuesta incorrecta para la trivia.
                                </Text>
                            </View>
                            <View>
                                <TextInput value={opcionC} onChangeText={setOpcionC} placeholder="Opción C (Falsa)" className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base" />
                                <Text className="text-xs text-slate-400 mt-1 ml-1">
                                    Escribí otra respuesta incorrecta para la trivia.
                                </Text>
                            </View>
                        </View>
                    )}

                    {tipoSeleccionado === "EXPLICACION" && (
                        <View>
                            <Text className="text-sm font-bold text-slate-700 mb-2 ml-1">Respuesta esperada (referencia para la IA)</Text>
                            <TextInput
                                value={respuestaEsperada}
                                onChangeText={setRespuestaEsperada}
                                placeholder="Ej: La pieza es importante porque muestra cómo se usaba en la vida cotidiana y qué técnicas desarrollaron."
                                multiline
                                numberOfLines={4}
                                className="w-full rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-base text-slate-800"
                                style={{ minHeight: 110, textAlignVertical: 'top' }}
                            />
                            <Text className="text-xs text-slate-500 mt-2 ml-1">
                                La IA compara la respuesta del visitante contra esta referencia. Escribí una respuesta modelo completa.
                            </Text>
                        </View>
                    )}
                </View>
            </ScrollView>

            <View className="p-6 border-t border-slate-100 bg-white flex-row gap-4" style={{ paddingBottom: insets.bottom + 20 }}>
                <Pressable 
                onPress={confirmarEliminar} accessibilityLabel="Eliminar misión"
                className="h-14 w-14 bg-red-50 rounded-2xl items-center justify-center border border-red-100 active:bg-red-100"
                >
                <Ionicons name="trash-outline" size={24} color="#ef4444" />
                </Pressable>
                
                <View className="flex-1">
                <Button 
                    label="Guardar Cambios" 
                    className="w-full bg-blue-600 rounded-2xl h-14"
                    onPress={editarMision}
                    disabled={procesando} 
                />
                </View>
            </View>
        <Modal
                animationType="slide"
                transparent={true}
                visible={modalVisible}
                onRequestClose={() => setModalVisible(false)}
            >
                <View className="flex-1 justify-end bg-slate-900/50">
                    <View className="bg-white rounded-t-3xl h-3/4 p-6" style={{ paddingBottom: insets.bottom }}>
                        <View className="flex-row justify-between items-center mb-6">
                            <View>
                                <Text className="text-xl font-bold text-slate-800">Seleccionar Objeto</Text>
                                <Text className="text-sm text-slate-500">¿Qué pieza deben escanear?</Text>
                            </View>
                            <Pressable onPress={() => setModalVisible(false)} className="p-2 bg-slate-100 rounded-full">
                                <Ionicons name="close" size={24} color="#64748b" />
                            </Pressable>
                        </View>

                        {cargandoObjetos ? (
                            <ActivityIndicator size="large" color="#3B82F6" className="mt-10" />
                        ) : (
                            <FlatList 
                                data={objetos}
                                keyExtractor={(item: any) => item.id.toString()}
                                showsVerticalScrollIndicator={false}
                                renderItem={({item}) => (
                                    <Pressable 
                                        onPress={() => {
                                            setObjetoId(item.id);
                                            setNombreObjeto(item.nombre);
                                            setModalVisible(false);
                                        }}
                                        className={`p-4 rounded-2xl border mb-3 flex-row items-center justify-between ${
                                            objetoId === item.id ? 'border-blue-500 bg-blue-50' : 'border-slate-200 bg-white'
                                        }`}
                                    >
                                        <View className="flex-1">
                                            <Text className="text-base font-bold text-slate-700">{item.nombre}</Text>
                                            <Text className="text-xs text-slate-500 mt-1" numberOfLines={1}>{item.descripcion}</Text>
                                        </View>
                                        {objetoId === item.id && (
                                            <Ionicons name="checkmark-circle" size={24} color="#3b82f6" />
                                        )}
                                    </Pressable>
                                )}
                                ListEmptyComponent={
                                    <Text className="text-center text-slate-500 mt-10 font-medium">No hay objetos cargados.</Text>
                                }
                            />
                        )}
                    </View>
                </View>
            </Modal>
        </View>
        </Zoomable>
    );
}