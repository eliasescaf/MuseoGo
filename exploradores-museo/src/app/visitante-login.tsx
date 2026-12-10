import {useState} from 'react';
import {View, Text, TextInput, Pressable, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from "expo-router";
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import { API_URL } from '../config/api';
import { useVisitanteStore } from '../store/useVisitanteStore';
import Zoomable from '../components/Zoomable';


export default function IngresoVisitanteScreen() {
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const [cargando, setCargando] = useState(false);
    const [alias, setAlias] = useState("");
    const {login} = useVisitanteStore();

    const aliasValido = /^[A-Za-z0-9-]{2,30}$/.test(alias.trim());
    const [esperandoMucho, setEsperandoMucho] = useState(false);

    const ingresar = async () => {
        if(!alias.trim()){
            Alert.alert("Falta tu alias", "Escribí un alias para empezar (letras, números o guiones).");
            return;
        }
        if (!aliasValido) {
            Alert.alert("Alias no válido", "Tu alias solo puede tener letras, números o guiones (2 a 30 caracteres).");
            return;
        }

        setCargando(true);
        setEsperandoMucho(false);
        const timerEspera = setTimeout(() => setEsperandoMucho(true), 3000);
        try{
            const respuesta = await fetch(`${API_URL}/visitantes`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({alias: alias.trim()})
            });

            if(respuesta.ok){
                const data = await respuesta.json();
                if (!data.token) {
                    Alert.alert("Error", "El servidor no devolvió tu sesión. Probá de nuevo.");
                    return;
                }
                // login() persiste la sesión y guarda el JWT en SecureStore
                await login(data.id, data.alias, data.token);
                Toast.show({
                    type: 'info',
                    text1: `¡Bienvenido al Museo, ${data.alias}!`,
                    text2: 'Preparate para tu recorrido',
                    position: 'top',
                    visibilityTime: 3000,
                });
                router.replace("/(visitante)/caminos");
            }else if(respuesta.status === 409){
                Alert.alert("Ese alias ya está en uso", "¿Sos vos? Si ya jugaste con este alias desde otro teléfono, elegí otro alias o pedile al equipo que lo libere.");
            }else if(respuesta.status >= 500){
                Alert.alert("El servidor no responde", "Probá de nuevo en unos minutos.");
            }else{
                Alert.alert("No se pudo registrar el alias", "Revisá el alias e intentá de nuevo.");
            }
        }
        catch(error){
            console.error(error);
            Alert.alert("Sin conexión", "No pudimos conectarnos con el museo. Revisá tu conexión y probá de nuevo.");
        }finally {
            clearTimeout(timerEspera);
            setCargando(false);
        }
    };

    return (
        <Zoomable>
        <KeyboardAvoidingView 
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            className="flex-1 bg-slate-50"
        >
            <View className="flex-1 px-6 justify-center" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
                
                <View className="items-center mb-10">
                    <View className="bg-blue-100 p-6 rounded-full mb-4">
                        <MaterialCommunityIcons name="compass-outline" size={64} color="#2563eb" />
                    </View>
                    <Text className="text-3xl font-bold text-slate-800 text-center">
                        MuseoGo
                    </Text>
                    <Text className="text-base text-slate-500 text-center mt-2">
                        Ingresá tu alias para registrar tus descubrimientos
                    </Text>
                </View>

                <View className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
                    <Text className="text-sm font-bold text-slate-700 mb-2 ml-1">Tu Alias</Text>
                    <TextInput
                        value={alias}
                        onChangeText={setAlias}
                        placeholder="Ej: IndianaJones99"
                        className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-base text-slate-800 focus:border-blue-500 focus:bg-white"
                        autoCapitalize="none"
                        autoCorrect={false}
                    />
                    <Text className={`text-xs mt-1 ml-1 ${alias && !aliasValido ? 'text-red-500 font-bold' : 'text-slate-400'}`}>
                        {alias && !aliasValido
                            ? 'Solo letras, números o guiones (2 a 30 caracteres)'
                            : 'Escribí el apodo con el que te van a ver otros visitantes (letras, números o guiones).'}
                    </Text>
                    <View className="h-5" />

                    <Pressable 
                        onPress={ingresar}
                        disabled={cargando || !aliasValido}
                        className={`w-full rounded-2xl h-14 items-center justify-center flex-row ${
                            cargando || !aliasValido ? 'bg-blue-300' : 'bg-blue-600 active:bg-blue-700'
                        }`}
                    >
                        <Text className="text-white font-bold text-lg mr-2">
                            {cargando ? (esperandoMucho ? 'Despertando el museo…' : 'Ingresando...') : 'Comenzar Recorrido'}
                        </Text>
                        {!cargando && <MaterialCommunityIcons name="arrow-right" size={20} color="white" />}
                    </Pressable>
                    {cargando && esperandoMucho && (
                        <Text className="text-xs text-slate-400 text-center mt-3">
                            El servidor puede tardar unos segundos en despertar la primera vez.
                        </Text>
                    )}
                    <Text className="text-[11px] text-slate-400 text-center mt-4">
                        Al jugar, tu respuesta la evalúa un servicio de IA (Groq). No guardamos fotos.
                    </Text>
                </View>

            </View>
        </KeyboardAvoidingView>
        </Zoomable>
    ); 
}