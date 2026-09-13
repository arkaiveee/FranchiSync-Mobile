import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
  Easing,
  Platform,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';

const { width } = require('react-native').Dimensions.get('window');
const MONO = Platform.OS === 'ios' ? 'Courier New' : 'monospace';

// ─── Brand palette (from HomeScreen) ─────────────────────────────────────────
const T = {
  green900: '#1B5E20', green800: '#2E7D32', green700: '#2c5c16',
  green600: '#43A047', green500: '#4CAF50',
  green200: '#A5D6A7', green100: '#C8E6C9', green50:  '#E8F5E9',
  teal800:  '#00695C', teal700:  '#00796B', teal600:  '#00897B',
  teal100:  '#B2DFDB', teal50:   '#E0F2F1',
  yellow: '#D4DF33',
  gold: '#F9A825',
  white:    '#FFFFFF',
  bg:       '#F0FAF4', border:   '#D1EEDD',
  ink:      '#0D2B1E', textDark: '#1A3A2A',
  muted:    '#5A7A65', mutedLt:  '#8AAD96',
};

const messages = [
  { id:1, name:'Eric Gyampo',     message:'Yes I have fresh onion',          time:'12:30', unread:1, avatar:'EG' },
  { id:2, name:'Justina Alorda',  message:'We can deliver to you anywhere',  time:'11:45', unread:2, avatar:'JA' },
  { id:3, name:'Pacifica Dosh',   message:'Yes we have it in available',     time:'10:20', unread:0, avatar:'PD' },
  { id:4, name:'Eric Gyampo',     message:'Thank you!',                      time:'10:00', unread:0, avatar:'EG' },
];

// ─── Animated wave layer ──────────────────────────────────────────────────────
function WaveLayer() {
  const a1 = useRef(new Animated.Value(0)).current;
  const a2 = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(Animated.timing(a1, { toValue:1, duration:7000, easing:Easing.linear, useNativeDriver:true })).start();
    Animated.loop(Animated.timing(a2, { toValue:1, duration:5200, easing:Easing.linear, useNativeDriver:true })).start();
  }, []);
  const tx1 = a1.interpolate({ inputRange:[0,1], outputRange:[0,-width*2] });
  const tx2 = a2.interpolate({ inputRange:[0,1], outputRange:[0,-width*2] });
  const W = width * 3, H = 70;
  const mkW = (yB, amp) => `M0,${yB} ` + Array.from({ length:12 }, (_,i) => {
    const x0=(i/12)*W, x1=((i+.5)/12)*W, x2=((i+1)/12)*W;
    return `C${x0+W/24},${yB-amp} ${x1-W/24},${yB+amp} ${x2},${yB}`;
  }).join(' ') + ` L${W},${H} L0,${H} Z`;
  return (
    <View style={{ overflow:'hidden', height:H, position:'absolute', left:0, right:0, bottom:0 }} pointerEvents="none">
      <Animated.View style={{ position:'absolute', transform:[{translateX:tx1}] }}>
        <Svg width={W} height={H}><Path d={mkW(28,12)} fill="rgba(255,255,255,0.22)"/></Svg>
      </Animated.View>
      <Animated.View style={{ position:'absolute', transform:[{translateX:tx2}] }}>
        <Svg width={W} height={H}><Path d={mkW(38,8)} fill="rgba(255,255,255,0.13)"/></Svg>
      </Animated.View>
    </View>
  );
}

// ─── Rising pollen dots ───────────────────────────────────────────────────────
function Pollen({ x, delay, dur }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.delay(delay),
      Animated.timing(a, { toValue:1, duration:dur, easing:Easing.linear, useNativeDriver:true }),
      Animated.timing(a, { toValue:0, duration:0, useNativeDriver:true }),
    ])).start();
  }, []);
  const ty = a.interpolate({ inputRange:[0,1], outputRange:[0,-80] });
  const op = a.interpolate({ inputRange:[0,.1,.8,1], outputRange:[0,.5,.2,0] });
  const sc = a.interpolate({ inputRange:[0,.5,1], outputRange:[.5,1,.2] });
  return (
    <Animated.View style={{
      position:'absolute', left:x, bottom:20,
      width:5, height:5, borderRadius:2.5,
      backgroundColor:'rgba(255,255,255,0.6)',
      transform:[{translateY:ty},{scale:sc}], opacity:op,
    }}/>
  );
}

// ─── Pulse ring ───────────────────────────────────────────────────────────────
function PulseRing({ color }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(Animated.sequence([
      Animated.timing(a, { toValue:1, duration:1000, easing:Easing.out(Easing.quad), useNativeDriver:true }),
      Animated.timing(a, { toValue:0, duration:0, useNativeDriver:true }),
      Animated.delay(500),
    ])).start();
  }, []);
  const sc = a.interpolate({ inputRange:[0,1], outputRange:[1,2.8] });
  const op = a.interpolate({ inputRange:[0,1], outputRange:[.6,0] });
  return (
    <View style={{ width:10, height:10, alignItems:'center', justifyContent:'center' }}>
      <Animated.View style={{ position:'absolute', width:10, height:10, borderRadius:5, backgroundColor:color, transform:[{scale:sc}], opacity:op }}/>
      <View style={{ width:7, height:7, borderRadius:3.5, backgroundColor:color }}/>
    </View>
  );
}

// ─── Animated message card ────────────────────────────────────────────────────
function MessageCard({ message, delay }) {
  const op = useRef(new Animated.Value(0)).current;
  const tx = useRef(new Animated.Value(20)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(op, { toValue:1, duration:380, delay, easing:Easing.out(Easing.quad), useNativeDriver:true }),
      Animated.timing(tx, { toValue:0, duration:380, delay, easing:Easing.out(Easing.quad), useNativeDriver:true }),
    ]).start();
  }, []);

  return (
    <Animated.View style={{ opacity:op, transform:[{translateX:tx}] }}>
      <TouchableOpacity style={s.messageCard} activeOpacity={0.85}>
        {/* Avatar */}
        <LinearGradient
          colors={[T.green800, T.teal600]}
          start={{x:0,y:0}} end={{x:1,y:1}}
          style={s.avatar}
        >
          <Text style={s.avatarText}>{message.avatar}</Text>
        </LinearGradient>

        <View style={s.messageInfo}>
          <View style={s.messageHeader}>
            <Text style={s.messageName}>{message.name}</Text>
            <Text style={s.messageTime}>{message.time}</Text>
          </View>
          <View style={s.messageFooter}>
            <Text style={s.messageText} numberOfLines={1}>{message.message}</Text>
            {message.unread > 0 && (
              <LinearGradient
                colors={[T.green800, T.teal600]}
                start={{x:0,y:0}} end={{x:1,y:1}}
                style={s.unreadBadge}
              >
                <Text style={s.unreadText}>{message.unread}</Text>
              </LinearGradient>
            )}
          </View>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────
export default function MessagesScreen() {
  const [selectedTab, setSelectedTab] = useState('all');

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" backgroundColor={T.green800}/>

      {/* ── HEADER ── */}
      <LinearGradient
        colors={[T.green800, T.teal600]}
        start={{x:0,y:0}} end={{x:1,y:1}}
        style={s.header}
      >
        <WaveLayer/>
        {[28,75,130,188,248,305].map((x,i) => (
          <Pollen key={i} x={x} delay={i*440} dur={2400+i*320}/>
        ))}

        <View style={s.headerTop}>
          <View>
            <Text style={s.eyebrow}>IFRANCHISE</Text>
            <Text style={s.headerTitle}>Messages</Text>
          </View>
          <View style={{ flexDirection:'row', gap:10, alignItems:'center' }}>
            <View style={s.liveChip}>
              <PulseRing color={T.yellow}/>
              <Text style={s.liveTxt}>LIVE</Text>
            </View>
            <TouchableOpacity style={s.iconBtn}>
              <Ionicons name="search" size={18} color={T.white}/>
            </TouchableOpacity>
          </View>
        </View>
      </LinearGradient>

      {/* ── TABS ── */}
      <View style={s.tabsRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap:7, paddingVertical:4 }}>
          {['all', 'unread', 'read'].map(tab => (
            <TouchableOpacity key={tab} onPress={() => setSelectedTab(tab)} activeOpacity={0.8}>
              {selectedTab === tab ? (
                <LinearGradient
                  colors={[T.green800, T.teal600]}
                  start={{x:0,y:0}} end={{x:1,y:0}}
                  style={s.tabOn}
                >
                  <Text style={s.tabOnTxt}>{tab.charAt(0).toUpperCase() + tab.slice(1)}</Text>
                  {tab === 'all' && (
                    <View style={s.tabBadge}>
                      <Text style={s.tabBadgeTxt}>10</Text>
                    </View>
                  )}
                </LinearGradient>
              ) : (
                <View style={s.tab}>
                  <Text style={s.tabTxt}>{tab.charAt(0).toUpperCase() + tab.slice(1)}</Text>
                </View>
              )}
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* ── MESSAGES LIST ── */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal:20, paddingTop:22, paddingBottom:90 }}
      >
        {/* Section label */}
        <View style={{ flexDirection:'row', alignItems:'center', gap:8, marginBottom:14 }}>
          <LinearGradient colors={[T.teal600, T.green500]} style={{ width:4, height:16, borderRadius:2 }}/>
          <Text style={{ fontSize:12, fontWeight:'800', color:T.textDark, letterSpacing:.8, textTransform:'uppercase', fontFamily:MONO }}>
            Conversations
          </Text>
        </View>

        {messages.map((msg, i) => (
          <MessageCard key={msg.id} message={msg} delay={i * 80}/>
        ))}
      </ScrollView>

      {/* ── FAB ── */}
      <TouchableOpacity style={s.fabWrapper} activeOpacity={0.88}>
        <LinearGradient
          colors={[T.green800, T.teal600]}
          start={{x:0,y:0}} end={{x:1,y:1}}
          style={s.fab}
        >
          <Ionicons name="add" size={28} color={T.white}/>
        </LinearGradient>
      </TouchableOpacity>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  root: { flex:1, backgroundColor:T.bg },

  // Header
  header: {
    paddingTop: Platform.OS === 'ios' ? 54 : 32,
    paddingBottom: 30,
    paddingHorizontal: 22,
    overflow: 'hidden',
  },
  headerTop:   { flexDirection:'row', justifyContent:'space-between', alignItems:'flex-start' },
  eyebrow:     { fontSize:9, fontWeight:'700', color:'rgba(255,255,255,0.6)', letterSpacing:2.5, fontFamily:MONO },
  headerTitle: { fontSize:24, fontWeight:'900', color:T.white, letterSpacing:-.6, marginTop:2 },

  liveChip: { flexDirection:'row', alignItems:'center', gap:7, backgroundColor:'rgba(255,255,255,0.18)', borderRadius:20, paddingHorizontal:11, paddingVertical:6, borderWidth:1, borderColor:'rgba(255,255,255,0.3)' },
  liveTxt:  { fontSize:9, fontWeight:'800', color:T.yellow, letterSpacing:1.5, fontFamily:MONO },
  iconBtn:  { width:38, height:38, borderRadius:12, backgroundColor:'rgba(255,255,255,0.18)', alignItems:'center', justifyContent:'center', borderWidth:1, borderColor:'rgba(255,255,255,0.25)' },

  // Tabs row
  tabsRow: { paddingHorizontal:20, paddingVertical:16, backgroundColor:T.white, borderBottomWidth:1, borderBottomColor:T.border },

  tab:      { paddingHorizontal:16, paddingVertical:7, borderRadius:20, backgroundColor:T.green50, borderWidth:1, borderColor:T.green100 },
  tabOn:    { paddingHorizontal:16, paddingVertical:7, borderRadius:20, flexDirection:'row', alignItems:'center' },
  tabTxt:   { fontSize:11.5, fontWeight:'600', color:T.muted, fontFamily:MONO },
  tabOnTxt: { fontSize:11.5, fontWeight:'800', color:T.white, fontFamily:MONO },
  tabBadge: { backgroundColor:'rgba(255,255,255,0.28)', paddingHorizontal:6, paddingVertical:2, borderRadius:10, marginLeft:6 },
  tabBadgeTxt: { color:T.white, fontSize:10, fontWeight:'800', fontFamily:MONO },

  // Message card
  messageCard: {
    flexDirection:'row',
    alignItems:'center',
    backgroundColor: T.white,
    borderRadius: 18,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: T.border,
    shadowColor: T.green800,
    shadowOffset: { width:0, height:3 },
    shadowOpacity: .07,
    shadowRadius: 8,
    elevation: 3,
  },
  avatar:     { width:48, height:48, borderRadius:14, justifyContent:'center', alignItems:'center', marginRight:12 },
  avatarText: { color:T.white, fontSize:14, fontWeight:'900', fontFamily:MONO },

  messageInfo:   { flex:1 },
  messageHeader: { flexDirection:'row', justifyContent:'space-between', alignItems:'center', marginBottom:5 },
  messageName:   { fontSize:14, fontWeight:'800', color:T.ink },
  messageTime:   { fontSize:10, color:T.mutedLt, fontFamily:MONO },
  messageFooter: { flexDirection:'row', justifyContent:'space-between', alignItems:'center' },
  messageText:   { fontSize:12.5, color:T.muted, flex:1, marginRight:8, lineHeight:18 },

  unreadBadge: { width:22, height:22, borderRadius:8, justifyContent:'center', alignItems:'center' },
  unreadText:  { color:T.white, fontSize:11, fontWeight:'900', fontFamily:MONO },

  // FAB
  fabWrapper: { position:'absolute', bottom:24, right:22 },
  fab: {
    width:56, height:56, borderRadius:16,
    justifyContent:'center', alignItems:'center',
    shadowColor: T.green800,
    shadowOffset: { width:0, height:4 },
    shadowOpacity: .3,
    shadowRadius: 8,
    elevation: 6,
  },
});