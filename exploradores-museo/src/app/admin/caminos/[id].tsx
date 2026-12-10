import { useLocalSearchParams, useRouter, useFocusEffect } from "expo-router";
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { Pressable, ScrollView, Text, TextInput, View, Alert, ActivityIndicator, LogBox, Modal, FlatList, BackHandler } from "react-native";
import { useState, useCallback, useEffect, useRef } from "react";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { API_URL } from "../../../config/api";
import { adminFetch } from "../../../utils/adminApi";
import Zoomable from "../../../components/Zoomable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import QRCode from "react-native-qrcode-svg";
import { imprimirPdfQRs } from "../../../utils/qrPdf";

LogBox.ignoreLogs([
  'findNodeHandle is deprecated in StrictMode',
  'Warning: findNodeHandle is deprecated'
]);

export default function DetalleCaminoScreen(){
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const { id } = useLocalSearchParams();
    const scrollRef = useRef(null);

    const [cargando, setCargando] = useState(true);
    const [procesando, setProcesando] = useState(false);
    
    const [nombre, setNombre] = useState("");
    const [descripcion, setDescripcion] = useState("");
    const [duracion, setDuracion] = useState("");
    const [dificultad, setDificultad] = useState("");
    const [activo, setActivo] = useState(true);
    const [misionesSeleccionadas, setMisionesSeleccionadas] = useState<any[]>([]);

    const [modalVisible, setModalVisible] = useState(false);
    const [misionesDisponibles, setMisionesDisponibles] = useState<any[]>([]);
    const [cargandoMisiones, setCargandoMisiones] = useState(false);

    const [caminosDisponibles, setCaminosDisponibles] = useState<any[]>([]);
    const [caminoRequeridoId, setCaminoRequeridoId] = useState<number | null>(null);
    const [modalCaminoVisible, setModalCaminoVisible] = useState(false);
    const [mostrarQRs, setMostrarQRs] = useState(false);
    const [generandoPdf, setGenerandoPdf] = useState(false);

    const descargarPdfQRs = async () => {
        const items = misionesSeleccionadas
            .filter((m: any) => m.objeto?.codigoQr)
            .map((m: any) => ({ nombre: m.objeto.nombre, codigoQr: m.objeto.codigoQr, misionTitulo: m.titulo }));
        if (items.length === 0) return;
        setGenerandoPdf(true);
        try {
            await imprimirPdfQRs(items, nombre || 'Camino');
        } catch (error: any) {
            console.error(error);
            Alert.alert('Error', `No se pudo generar el PDF de QRs: ${error?.message || 'error desconocido'}`);
        } finally {
            setGenerandoPdf(false);
        }
    };

    const nombreCaminoRequerido = caminosDisponibles.find(c => c.id === caminoRequeridoId)?.nombre;

    useEffect(() => {
        const fetchCaminos = async () => {
            try {
                const respuesta = await fetch(`${API_URL}/caminos`);
                if (respuesta.ok) {
                    const data = await respuesta.json();
                    // Excluimos el camino actual para que no se requiera a sí mismo
                    setCaminosDisponibles(data.filter((c: any) => c.id !== Number(id)));
                }
            } catch (error) {
                console.error("Error al cargar caminos:", error);
            }
        };
        fetchCaminos();
    }, [id]);

    useEffect(() => {
        const backHandler = BackHandler.addEventListener(
            'hardwareBackPress',
            () => {
                router.replace("/admin/caminos");
                return true;
            }
        );
        return () => backHandler.remove();
    }, [router]);

    useFocusEffect(
        useCallback(() => {
        const cargarCamino = async () => {
            try {
                const respuesta = await fetch(`${API_URL}/caminos/${id}`)
                if (respuesta.ok) {
                    const camino = await respuesta.json();
                    setNombre(camino.nombre);
                    setDescripcion(camino.descripcion);
                    setDuracion(camino.duracion ? camino.duracion.toString() : "");
                    setDificultad(camino.dificultad || "");
                    setActivo(camino.activo);
                    setCaminoRequeridoId(camino.caminoRequeridoId ?? null);

                    if (camino.misiones) {
                        const misionesMapeadas = camino.misiones.map((relacion: any) => ({
                            id: relacion.mision.id,
                            titulo: relacion.mision.titulo,
                            tipo: relacion.mision.tipo,
                            descripcion: relacion.mision.descripcion,
                            activo: relacion.mision.activo, // Capturamos estado de la misión
                            objeto: relacion.mision.objeto  // Capturamos el objeto asociado
                        }));
                        setMisionesSeleccionadas(misionesMapeadas);
                    }
                } else {
                    Alert.alert("Error", "No se pudo cargar el camino");
                    router.replace("/admin/caminos");
                }
            } catch (error) {
                console.error(error);
                Alert.alert("Error", "No se pudo conectar con el servidor");
            } finally {
                setCargando(false);
            }
        }
        cargarCamino();

        return () => {};
    }, [id])
    );

    // Si la pantalla se reutiliza con otro id (ej: router.replace a la copia
    // recién creada), el estado no se re-inicializa: al menos restauramos esto
    useEffect(() => {
        setProcesando(false);
    }, [id]);
    
    const editarCamino = async () => {
        try {
            if (!nombre.trim() || !descripcion.trim()) {
                Alert.alert("Error", "Completá el nombre y la descripción");
                return;
            }
            if (!Number.isInteger(Number(duracion)) || Number(duracion) <= 0) {
                Alert.alert("Duración no válida", "La duración tiene que ser un entero mayor que 0 minutos.");
                return;
            }
            if (activo && misionesSeleccionadas.length === 0) {
                Alert.alert("Camino sin misiones", "Un camino sin misiones no puede activarse. Agregale al menos una misión o dejalo oculto.");
                return;
            }

            setProcesando(true);

            const respuesta = await adminFetch(`${API_URL}/caminos/${id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    nombre,
                    descripcion,
                    duracion: Number(duracion),
                    dificultad: dificultad.trim() || null,
                    activo,
                    caminoRequeridoId,
                    misiones: misionesSeleccionadas.map((m, index) => ({
                        misionId: m.id,
                        orden: index + 1
                    }))
                }),
            });

            if (respuesta.ok) {
                Alert.alert("¡Listo!", "El camino fue actualizado correctamente");
                router.replace("/admin/caminos");
            } else {
                const dataError = await respuesta.json().catch(() => null);
                Alert.alert("Error", dataError?.error || dataError?.message || "Hubo un error al actualizar el camino");
            }
        } catch (error) {
            console.error(error);
            Alert.alert("Error", "No se pudo conectar con el servidor");
        } finally {
            setProcesando(false);
        }
    }

    const duplicarCamino = () => {
        Alert.alert(
            "Duplicar camino",
            `Se va a crear "${nombre} (Copia)" con las mismas misiones, en pausa hasta que la actives. ¿Continuar?`,
            [
                { text: "Cancelar", style: "cancel" },
                {
                    text: "Duplicar",
                    onPress: async () => {
                        setProcesando(true);
                        try {
                            const respuesta = await adminFetch(`${API_URL}/caminos/${id}/duplicar`, { method: 'POST' });
                            if (respuesta.ok) {
                                const copia = await respuesta.json();
                                Alert.alert("¡Listo!", `Se creó "${copia.nombre}". Está inactiva: ajustála y activála cuando quieras.`);
                                // Reseteamos antes de navegar: si el componente se reutiliza
                                // con el id de la copia, el estado no se re-inicializa solo
                                setProcesando(false);
                                // Abrimos directamente la copia para seguir editando
                                router.replace(`/admin/caminos/${copia.id}`);
                            } else {
                                Alert.alert("Error", "Hubo un problema al duplicar el camino");
                                setProcesando(false);
                            }
                        } catch (error) {
                            console.error(error);
                            Alert.alert("Error", "No se pudo conectar al servidor");
                        } finally {
                            // Red de seguridad: el botón de guardar nunca queda deshabilitado
                            setProcesando(false);
                        }
                    }
                }
            ]
        );
    };

    const confirmarEliminar = async () => {
        Alert.alert("¿Eliminar camino?", "Esta acción no se puede deshacer", [
            { text: "Cancelar", style: "cancel" },
            { text: "Eliminar", style: "destructive", onPress: async () => {
                setProcesando(true);
                try {
                    const respuesta = await adminFetch(`${API_URL}/caminos/${id}`, { method: 'DELETE' });

                    if (respuesta.ok) {
                        Alert.alert("¡Listo!", "El camino fue eliminado");
                        router.replace("/admin/caminos")
                    } else {
                        Alert.alert("Error", "Hubo un problema al eliminar el camino");
                        setProcesando(false);
                    }
                } catch (error) {
                    console.error(error);
                    Alert.alert("Error", "No se pudo conectar con el servidor");
                } finally {
                    setProcesando(false);
                }
            }}
        ]);
    };

    const abrirModalMisiones = async () => {
        setModalVisible(true);
        setCargandoMisiones(true);
        try {
            const respuesta = await fetch(`${API_URL}/misiones`);
            if (respuesta.ok) {
                const data = await respuesta.json();
                // Filtramos para que el admin solo pueda agregar misiones sanas (activas y sin objetos inactivos)
                const misionesSanas = data.filter((m: any) => m.activo && (!m.objeto || m.objeto.activo !== false));
                setMisionesDisponibles(misionesSanas);
            }
        } catch (error) {
            console.error(error);
            Alert.alert("Error", "No se pudieron cargar las misiones");
        } finally {
            setCargandoMisiones(false);
        }
    };

    const agregarMision = (mision: any) => {
        if (misionesSeleccionadas.some(m => m.id === mision.id)) {
            Alert.alert("Aviso", "Esta misión ya está en el recorrido");
            return;
        }
        setMisionesSeleccionadas([...misionesSeleccionadas, mision]);
        setModalVisible(false);
    };

    const removerMision = (id: number) => {
        setMisionesSeleccionadas(misionesSeleccionadas.filter(m => m.id !== id));
    };

    // ADM11: reordenar con flechas (el orden de la lista es el orden del camino)
    const moverMision = (index: number, direccion: -1 | 1) => {
        const destino = index + direccion;
        if (destino < 0 || destino >= misionesSeleccionadas.length) return;
        const copia = [...misionesSeleccionadas];
        const [movida] = copia.splice(index, 1);
        copia.splice(destino, 0, movida);
        setMisionesSeleccionadas(copia);
    };

    if (cargando) {
        return (
            <View className="flex-1 bg-white items-center justify-center">
                <ActivityIndicator size="large" color="#2563eb" />
            </View>
        );
    }

    return (
        <Zoomable scrollRef={scrollRef}>
        <View className="flex-1 bg-white" style={{ paddingTop: insets.top }}>
            
            <View className="flex-row items-center px-4 py-4 border-b border-slate-100">
                <Pressable onPress={() => router.replace("/admin/caminos")} className="p-2 -ml-2 active:bg-slate-100 rounded-full">
                    <Ionicons name="arrow-back" size={24} color="#334155" />
                </Pressable>
                <Text className="text-lg font-bold text-slate-800 ml-2 flex-1">Detalle del camino</Text>
                <Pressable
                    onPress={duplicarCamino}
                    disabled={procesando}
                    className="flex-row items-center bg-slate-100 px-3 py-2 rounded-xl border border-slate-200 active:bg-slate-200"
                >
                    <Ionicons name="copy-outline" size={15} color="#334155" />
                    <Text className="text-xs font-bold text-slate-700 ml-1.5">Duplicar</Text>
                </Pressable>
            </View>

            <ScrollView ref={scrollRef} className="flex-1 px-6 pt-6" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>
                <View className="gap-6">
                    <View>
                        <Text className="text-sm font-bold text-slate-700 mb-2 ml-1">Nombre del recorrido</Text>
                        <Input placeholder="Ej: Tour Jurásico Interactivo" value={nombre} onChangeText={setNombre} />
                        <Text className="text-xs text-slate-400 mt-1 ml-1">
                            Escribí el nombre con el que los visitantes van a ver el recorrido.
                        </Text>
                    </View>

                    <View>
                        <Text className="text-sm font-bold text-slate-700 mb-2 ml-1">Duración estimada (minutos)</Text>
                        <Input placeholder="Ej: 45" keyboardType="numeric" value={duracion} onChangeText={setDuracion} />
                        {duracion && (!Number.isInteger(parseInt(duracion)) || parseInt(duracion) <= 0) ? (
                            <Text className="text-xs text-red-500 font-bold mt-1 ml-1">Tiene que ser mayor que 0</Text>
                        ) : (
                            <Text className="text-xs text-slate-400 mt-1 ml-1">
                                Escribí cuántos minutos dura el recorrido (solo el número).
                            </Text>
                        )}
                    </View>

                    <View>
                        <Text className="text-sm font-bold text-slate-700 mb-2 ml-1">Dificultad (opcional)</Text>
                        <Input placeholder="Baja, Media o Alta (vacío = se calcula sola)" value={dificultad} onChangeText={setDificultad} />
                    </View>

                    <View>
                        <Text className="text-sm font-bold text-slate-700 mb-2 ml-1">Descripción</Text>
                        <TextInput
                            placeholder="Describe el recorrido y lo que los visitantes aprenderán."
                            multiline
                            numberOfLines={4}
                            value={descripcion}
                            onChangeText={setDescripcion}
                            className="w-full rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-base text-zinc-900 focus:border-blue-500"
                            style={{ minHeight: 100, textAlignVertical: 'top' }}
                        />
                        <Text className="text-xs text-slate-400 mt-1 ml-1">
                            Escribí una descripción breve del recorrido para que los visitantes sepan de qué trata.
                        </Text>
                    </View>
                </View>

                <View className="pt-6 border-t border-slate-100 mt-6">
                    <View className="flex-row items-center justify-between mb-4">
                        <View>
                            <Text className="text-lg font-bold text-slate-800">Misiones del Recorrido</Text>
                            <Text className="text-xs text-slate-500">Agregá los retos en orden</Text>
                        </View>
                    </View>

                    <Pressable onPress={abrirModalMisiones} className="flex-row items-center justify-center bg-blue-50 py-3 rounded-xl border border-blue-200 border-dashed mb-4 active:bg-blue-100">
                        <FontAwesome6 name="plus" size={16} color="#2563eb" />
                        <Text className="text-blue-600 font-bold ml-2">Seleccionar Misión</Text>
                    </Pressable>

                    {/* Idea del informe: ver/imprimir en lote los QR de los objetos de este camino */}
                    <Pressable
                        onPress={() => setMostrarQRs(true)}
                        disabled={!misionesSeleccionadas.some((m: any) => m.objeto?.codigoQr)}
                        accessibilityLabel="Ver QRs para imprimir"
                        className={`flex-row items-center justify-center bg-white py-3 rounded-xl border border-slate-200 mb-4 ${misionesSeleccionadas.some((m: any) => m.objeto?.codigoQr) ? 'active:bg-slate-50' : 'opacity-40'}`}
                    >
                        <MaterialCommunityIcons name="qrcode-scan" size={16} color="#334155" />
                        <Text className="text-slate-700 font-bold ml-2">Ver QRs para imprimir</Text>
                    </Pressable>

                    <View className="gap-2">
                        {misionesSeleccionadas.map((mision, index) => {
                            // Evaluamos si debe mostrarse gris/inactiva
                            const misionInactiva = mision.activo === false;
                            const objetoInactivo = mision.objeto && mision.objeto.activo === false;
                            const estaDeshabilitada = misionInactiva || objetoInactivo;

                            return (
                                <View 
                                    key={mision.id} 
                                    className={`flex-row items-center p-3 rounded-xl border ${estaDeshabilitada ? 'bg-slate-100 border-slate-200 opacity-80' : 'bg-slate-50 border-slate-200'}`}
                                >
                                    <View className="bg-slate-200 h-6 w-6 rounded-full items-center justify-center mr-3">
                                        <Text className="text-xs font-bold text-slate-700">{index + 1}</Text>
                                    </View>
                                    
                                    <View className="flex-1 pr-2">
                                        <Text className={`font-semibold ${estaDeshabilitada ? 'text-slate-500' : 'text-slate-700'}`}>
                                            {mision.titulo}
                                        </Text>
                                        
                                        {/* Alerta de Objeto Inactivo */}
                                        {objetoInactivo && (
                                            <View className="flex-row items-center mt-1">
                                                <Ionicons name="warning-outline" size={12} color="#d97706" />
                                                <Text className="text-[10px] font-bold text-amber-700 ml-1">
                                                    Objeto inactivo (Paso bloqueado)
                                                </Text>
                                            </View>
                                        )}
                                        
                                        {/* Alerta de Misión Inactiva */}
                                        {misionInactiva && !objetoInactivo && (
                                            <View className="flex-row items-center mt-1">
                                                <Ionicons name="eye-off-outline" size={12} color="#475569" />
                                                <Text className="text-[10px] font-bold text-slate-500 ml-1">
                                                    Misión inactiva manualmente
                                                </Text>
                                            </View>
                                        )}
                                    </View>

                                    <Pressable onPress={() => moverMision(index, -1)} disabled={index === 0} accessibilityLabel="Subir misión" className={`p-2 rounded-lg ${index === 0 ? 'opacity-30' : 'active:bg-blue-50'}`}>
                                        <Ionicons name="arrow-up" size={18} color="#334155" />
                                    </Pressable>
                                    <Pressable onPress={() => moverMision(index, 1)} disabled={index === misionesSeleccionadas.length - 1} accessibilityLabel="Bajar misión" className={`p-2 rounded-lg ${index === misionesSeleccionadas.length - 1 ? 'opacity-30' : 'active:bg-blue-50'}`}>
                                        <Ionicons name="arrow-down" size={18} color="#334155" />
                                    </Pressable>
                                    <Pressable onPress={() => removerMision(mision.id)} accessibilityLabel="Quitar misión" className="p-2 active:bg-red-50 rounded-lg">
                                        <MaterialCommunityIcons name="trash-can-outline" size={20} color="#ef4444" />
                                    </Pressable>
                                </View>
                            );
                        })}
                    </View>
                </View>

                <View className="py-4 border-t border-slate-100 mt-6">
                    <Text className="text-sm font-bold text-slate-700 mb-2 ml-1">Desbloqueo (opcional)</Text>
                    <Pressable
                        onPress={() => setModalCaminoVisible(true)}
                        className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 flex-row items-center justify-between active:bg-slate-50"
                    >
                        <Text className={nombreCaminoRequerido ? "text-base text-slate-800" : "text-base text-slate-400"}>
                            {nombreCaminoRequerido ?? "Ninguno — disponible siempre"}
                        </Text>
                        <Ionicons name="chevron-down" size={18} color="#64748b" />
                    </Pressable>
                    <Text className="text-xs text-slate-500 mt-2 ml-1">
                        Si elegís un camino, el visitante deberá completarlo antes de poder iniciar este.
                    </Text>
                </View>

                <View className="flex-row items-center justify-between py-4 border-t border-slate-100 mt-6">
                    <View>
                        <Text className="text-base font-bold text-slate-800">Camino Activo</Text>
                        <Text className="text-xs text-slate-500">{activo ? 'Visible para los visitantes' : 'Oculto para los visitantes'}</Text>
                    </View>
                    <Pressable 
                        onPress={() => setActivo(!activo)}
                        accessibilityRole="switch"
                        accessibilityState={{ checked: activo }}
                        accessibilityLabel="Camino activo"
                        className={`w-14 h-8 rounded-full justify-center px-1 transition-colors ${activo ? 'bg-emerald-500' : 'bg-slate-300'}`}
                    >
                        <View className={`w-6 h-6 bg-white rounded-full shadow-sm transition-transform ${activo ? 'translate-x-6' : 'translate-x-0'}`} />
                    </Pressable>
                </View>
            </ScrollView>

            <View className="p-6 border-t border-slate-100 bg-white flex-row gap-4" style={{ paddingBottom: insets.bottom + 20 }}>
                <Pressable onPress={confirmarEliminar} accessibilityLabel="Eliminar camino" className="h-14 w-14 bg-red-50 rounded-2xl items-center justify-center border border-red-100 active:bg-red-100">
                    <Ionicons name="trash-outline" size={24} color="#ef4444" />
                </Pressable>
                
                <View className="flex-1">
                    <Button label="Guardar Cambios" className="w-full bg-blue-600 rounded-2xl h-14" onPress={editarCamino} disabled={procesando} />
                </View>
            </View>

            {/* Modal para agregar misiones */}
            <Modal animationType="slide" transparent={true} visible={modalVisible} onRequestClose={() => setModalVisible(false)}>
                <View className="flex-1 justify-end bg-slate-900/50">
                    <View className="bg-white rounded-t-3xl h-3/4 p-6" style={{ paddingBottom: insets.bottom }}>
                        <View className="flex-row justify-between items-center mb-6">
                            <View>
                                <Text className="text-xl font-bold text-slate-800">Agregar Misión</Text>
                                <Text className="text-sm text-slate-500">Seleccioná un reto para el recorrido</Text>
                            </View>
                            <Pressable onPress={() => setModalVisible(false)} className="p-2 bg-slate-100 rounded-full">
                                <Ionicons name="close" size={24} color="#64748b" />
                            </Pressable>
                        </View>

                        {cargandoMisiones ? (
                            <ActivityIndicator size="large" color="#3B82F6" className="mt-10" />
                        ) : (
                            <FlatList 
                                data={misionesDisponibles}
                                keyExtractor={(item: any) => item.id.toString()}
                                showsVerticalScrollIndicator={false}
                                renderItem={({item}) => (
                                    <Pressable 
                                        onPress={() => agregarMision(item)}
                                        className="p-4 rounded-2xl border mb-3 flex-row items-center justify-between border-slate-200 bg-white active:bg-slate-50"
                                    >
                                        <View className="flex-1 pr-4">
                                            <Text className="text-base font-bold text-slate-700">{item.titulo}</Text>
                                            <Text className="text-xs text-slate-500 mt-1" numberOfLines={2}>{item.descripcion || "Sin descripción"}</Text>
                                        </View>
                                        <View className="bg-slate-100 px-3 py-1 rounded-full">
                                            <Text className="text-xs font-bold text-slate-500">{item.tipo}</Text>
                                        </View>
                                    </Pressable>
                                )}
                                ListEmptyComponent={
                                    <Text className="text-center text-slate-500 mt-10 font-medium">No hay misiones disponibles.</Text>
                                }
                            />
                        )}
                    </View>
                </View>
            </Modal>

            <Modal
                animationType="slide"
                transparent={true}
                visible={modalCaminoVisible}
                onRequestClose={() => setModalCaminoVisible(false)}
            >
                <View className="flex-1 justify-end bg-slate-900/50">
                    <View className="bg-white rounded-t-3xl h-2/3 p-6" style={{ paddingBottom: insets.bottom }}>
                        <View className="flex-row justify-between items-center mb-6">
                            <View>
                                <Text className="text-xl font-bold text-slate-800">Camino previo</Text>
                                <Text className="text-sm text-slate-500">¿Qué debe completar el visitante antes?</Text>
                            </View>
                            <Pressable onPress={() => setModalCaminoVisible(false)} className="p-2 bg-slate-100 rounded-full">
                                <Ionicons name="close" size={24} color="#64748b" />
                            </Pressable>
                        </View>

                        <FlatList
                            data={[{ id: null, nombre: "Ninguno — disponible siempre" }, ...caminosDisponibles]}
                            keyExtractor={(item: any) => String(item.id)}
                            showsVerticalScrollIndicator={false}
                            renderItem={({ item }) => (
                                <Pressable
                                    onPress={() => {
                                        setCaminoRequeridoId(item.id);
                                        setModalCaminoVisible(false);
                                    }}
                                    className={`p-4 rounded-2xl border mb-3 flex-row items-center justify-between ${
                                        caminoRequeridoId === item.id ? 'border-blue-500 bg-blue-50' : 'border-slate-200 bg-white'
                                    }`}
                                >
                                    <Text className="text-base font-bold text-slate-700 flex-1">{item.nombre}</Text>
                                    {caminoRequeridoId === item.id && (
                                        <Ionicons name="checkmark-circle" size={22} color="#2563eb" />
                                    )}
                                </Pressable>
                            )}
                        />
                    </View>
                </View>
            </Modal>

            {/* QRs imprimibles en lote: un código grande por objeto, listo para capturar/imprimir */}
            <Modal animationType="slide" transparent={true} visible={mostrarQRs} onRequestClose={() => setMostrarQRs(false)}>
                <View className="flex-1 justify-end bg-slate-900/50">
                    <View className="bg-white rounded-t-3xl h-5/6 p-6" style={{ paddingBottom: insets.bottom }}>
                        <View className="flex-row items-center justify-between mb-4">
                            <View>
                                <Text className="text-xl font-bold text-slate-800">QRs de «{nombre}»</Text>
                                <Text className="text-sm text-slate-500">Imprimí o capturá cada código junto a su pieza</Text>
                            </View>
                            <Pressable onPress={() => setMostrarQRs(false)} accessibilityLabel="Cerrar" className="p-2 active:bg-slate-100 rounded-full">
                                <Ionicons name="close" size={24} color="#334155" />
                            </Pressable>
                        </View>
                        <Pressable
                            onPress={descargarPdfQRs}
                            disabled={generandoPdf || !misionesSeleccionadas.some((m: any) => m.objeto?.codigoQr)}
                            accessibilityLabel="Descargar PDF con todos los QRs"
                            className={`flex-row items-center justify-center rounded-2xl py-3 mb-4 ${generandoPdf ? 'bg-blue-300' : 'bg-blue-600 active:bg-blue-700'}`}
                        >
                            <MaterialCommunityIcons name="file-pdf-box" size={18} color="white" />
                            <Text className="text-white font-bold ml-2">
                                {generandoPdf ? 'Generando PDF…' : 'Descargar PDF con todos los QRs'}
                            </Text>
                        </Pressable>
                        <FlatList
                            data={misionesSeleccionadas.filter((m: any) => m.objeto?.codigoQr)}
                            keyExtractor={(item: any) => String(item.id)}
                            showsVerticalScrollIndicator={false}
                            renderItem={({ item }) => (
                                <View className="items-center border border-slate-200 rounded-3xl p-5 mb-4 bg-white">
                                    <Text className="text-base font-bold text-slate-800 mb-1">{item.objeto.nombre}</Text>
                                    <Text className="text-xs text-slate-400 mb-3">{item.objeto.codigoQr}</Text>
                                    <QRCode value={item.objeto.codigoQr} size={190} />
                                </View>
                            )}
                            ListEmptyComponent={<Text className="text-center text-slate-400 mt-8">Ninguna misión seleccionada tiene un objeto con QR.</Text>}
                        />
                    </View>
                </View>
            </Modal>
        </View>
        </Zoomable>
    );
}