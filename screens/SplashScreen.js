import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Easing,
  SafeAreaView,
  StatusBar,
  Dimensions,
  TouchableOpacity,
  PanResponder,
  ImageBackground,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

/* ---------- Brand tokens ---------- */
const COLORS = {
  cream: '#FFFFFF',
  white: '#ffffff',
  ink: '#2c5c16',
  muted: 'rgba(255,248,232,0.78)',
  green900: '#3b791e',
  greenDeep: '#2c5c16',
  green700: '#509820',
  lime: '#509820',
  gold: '#d4a63c',
};

export default function SplashScreen({ navigation }) {
  /*
   * Monitor rotation
   * Starts with the automatic 360° intro,
   * then the user can drag/swipe it freely.
   */
  const rotation = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.6)).current;
  const imageOpacity = useRef(new Animated.Value(0)).current;

  const dragStartRotation = useRef(360);

  /* Copy entrance */
  const copyOpacity = useRef(new Animated.Value(0)).current;
  const copyTranslate = useRef(new Animated.Value(16)).current;

  /* Splash decoration animations */
  const splashFloat = useRef(new Animated.Value(0)).current;
  const splashPulse = useRef(new Animated.Value(0)).current;

  /* Exit animation */
  const exitTranslate = useRef(new Animated.Value(0)).current;
  const exitOpacity = useRef(new Animated.Value(1)).current;

  /* ---------------------------------------------------
     MANUAL MONITOR ROTATION
  --------------------------------------------------- */

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,

      onMoveShouldSetPanResponder: (_, gestureState) =>
        Math.abs(gestureState.dx) > 3,

      onPanResponderGrant: () => {
        rotation.stopAnimation((currentRotation) => {
          dragStartRotation.current = currentRotation;
        });
      },

      onPanResponderMove: (_, gestureState) => {
        /*
         * Change 0.8 to:
         *
         * 0.5 = slower
         * 0.8 = balanced
         * 1.2 = faster
         */
        const sensitivity = 0.8;

        rotation.setValue(
          dragStartRotation.current +
            gestureState.dx * sensitivity
        );
      },

      onPanResponderRelease: (_, gestureState) => {
        dragStartRotation.current =
          dragStartRotation.current +
          gestureState.dx * 0.8;
      },

      onPanResponderTerminate: (_, gestureState) => {
        dragStartRotation.current =
          dragStartRotation.current +
          gestureState.dx * 0.8;
      },
    })
  ).current;

  /* ---------------------------------------------------
     INTRO ANIMATION
  --------------------------------------------------- */

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.timing(rotation, {
          toValue: 360,
          duration: 1100,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),

        Animated.timing(scale, {
          toValue: 1,
          duration: 1100,
          easing: Easing.out(Easing.back(1.1)),
          useNativeDriver: true,
        }),

        Animated.timing(imageOpacity, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
      ]),

      Animated.parallel([
        Animated.timing(copyOpacity, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),

        Animated.timing(copyTranslate, {
          toValue: 0,
          duration: 500,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]).start(() => {
      dragStartRotation.current = 360;
    });

    /*
     * Gentle floating movement behind monitor
     */
    Animated.loop(
      Animated.sequence([
        Animated.timing(splashFloat, {
          toValue: 1,
          duration: 2600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),

        Animated.timing(splashFloat, {
          toValue: 0,
          duration: 2600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    ).start();

    /*
     * Gentle background pulse
     */
    Animated.loop(
      Animated.sequence([
        Animated.timing(splashPulse, {
          toValue: 1,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),

        Animated.timing(splashPulse, {
          toValue: 0,
          duration: 1800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  /* ---------------------------------------------------
     ROTATION INTERPOLATION
  --------------------------------------------------- */

  const rotateY = rotation.interpolate({
    inputRange: [-720, 0, 720],
    outputRange: ['-720deg', '0deg', '720deg'],
    extrapolate: 'extend',
  });

  /*
   * Back face uses the same rotation plus 180 degrees.
   * With backfaceVisibility hidden:
   *   0° / 360°  = dashboard-monitor.png
   *   180°       = monitor2.png
   */
  const backRotateY = rotation.interpolate({
    inputRange: [-720, 0, 720],
    outputRange: ['-540deg', '180deg', '900deg'],
    extrapolate: 'extend',
  });

  /* Splash animations */

  const splashTranslateY = splashFloat.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -10],
  });

  const splashTranslateX = splashFloat.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 6],
  });

  const splashScale = splashPulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.08],
  });

  const splashOpacity = splashPulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.45, 0.7],
  });

  /* ---------------------------------------------------
     NAVIGATION
  --------------------------------------------------- */

  const handleApplyNow = () => {
    Animated.parallel([
      Animated.timing(exitTranslate, {
        toValue: SCREEN_HEIGHT,
        duration: 480,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),

      Animated.timing(exitOpacity, {
        toValue: 0,
        duration: 420,
        useNativeDriver: true,
      }),
    ]).start(() => {
      navigation.navigate('FranchiseForm');
    });
  };

  const handleLogin = () => {
    navigation.navigate('Login');
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" />

      <ImageBackground
        source={require('../assets/welcomepage.png')}
        resizeMode="cover"
        style={styles.backgroundImage}
        imageStyle={styles.backgroundImageStyle}
      >
        <View pointerEvents="none" style={styles.backgroundOverlay} />
        <Animated.View
          style={[
            styles.content,
            {
              transform: [
                {
                  translateY: exitTranslate,
                },
              ],
              opacity: exitOpacity,
            },
          ]}
        >
          {/* =================================================
              MONITOR AREA
          ================================================= */}

          <View
            style={styles.imageStage}
            {...panResponder.panHandlers}
          >
            {/* -----------------------------------------------
                SPLASH BACKGROUND
            ----------------------------------------------- */}

            <Animated.View
              pointerEvents="none"
              style={[
                styles.splashContainer,
                {
                  opacity: splashOpacity,
                  transform: [
                    {
                      translateY: splashTranslateY,
                    },
                    {
                      translateX: splashTranslateX,
                    },
                    {
                      scale: splashScale,
                    },
                  ],
                },
              ]}
            >
              {/* Large outer gold ring */}
              <View style={styles.goldRing} />

              {/* Green glass circle */}
              <View style={styles.greenSplashLarge} />

              {/* Gold translucent circle */}
              <View style={styles.goldSplashLarge} />

              {/* Small decorative dots */}
              <View style={styles.dotOne} />
              <View style={styles.dotTwo} />
              <View style={styles.dotThree} />
              <View style={styles.dotFour} />

              {/* Decorative diagonal bars */}
              <View style={styles.goldBarOne} />
              <View style={styles.goldBarTwo} />

              {/* Small outlined circle */}
              <View style={styles.smallRing} />
            </Animated.View>

            {/* -----------------------------------------------
                ROTATABLE MONITOR
            ----------------------------------------------- */}

            <View style={styles.monitorFaces}>
              {/* FRONT: original monitor */}
              <Animated.Image
                source={require('../assets/dashboard-monitor.png')}
                resizeMode="contain"
                style={[
                  styles.image,
                  styles.monitorFace,
                  {
                    opacity: imageOpacity,
                    transform: [
                      { perspective: 1100 },
                      { scale },
                      { rotateY },
                    ],
                  },
                ]}
              />

              {/* BACK: shown automatically when the monitor is rotated */}
              <Animated.Image
                source={require('../assets/monitor2.png')}
                resizeMode="contain"
                style={[
                  styles.image,
                  styles.monitorFace,
                  {
                    opacity: imageOpacity,
                    transform: [
                      { perspective: 1100 },
                      { scale },
                      { rotateY: backRotateY },
                    ],
                  },
                ]}
              />
            </View>

            {/* Swipe hint */}

            <Animated.View
              pointerEvents="none"
              style={[
                styles.rotateHint,
                {
                  opacity: copyOpacity,
                },
              ]}
            >
              <Ionicons
                name="swap-horizontal-outline"
                size={12.9}
                color="rgba(255,248,232,0.82)"
              />

              <Text style={styles.rotateHintText}>
                Swipe to rotate
              </Text>
            </Animated.View>
          </View>

          {/* =================================================
              COPY
          ================================================= */}

          <Animated.View
            style={[
              styles.copy,
              {
                opacity: copyOpacity,

                transform: [
                  {
                    translateY: copyTranslate,
                  },
                ],
              },
            ]}
          >
            <View style={styles.eyebrowPill}>
              <View style={styles.eyebrowDot} />

              <Text style={styles.eyebrowText}>
                Welcome, Partner!
              </Text>
            </View>

            <Text style={styles.title}>
              Run your franchise on FranchiSync
            </Text>

            <Text style={styles.subtitle}>
              AI recommendations, live sales analytics, and
              mobile ordering — in one place.
            </Text>
          </Animated.View>

          {/* =================================================
              CTA
          ================================================= */}

          <Animated.View
            style={[
              styles.ctaArea,
              {
                opacity: copyOpacity,

                transform: [
                  {
                    translateY: copyTranslate,
                  },
                ],
              },
            ]}
          >
            <TouchableOpacity
              style={styles.applyButton}
              onPress={handleApplyNow}
              activeOpacity={0.88}
            >
              <Text style={styles.applyText}>
                Apply now
              </Text>

              <Ionicons
                name="arrow-forward"
                size={16.6}
                color={COLORS.ink}
                style={{
                  marginLeft: 5.4,
                }}
              />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleLogin}
              hitSlop={{
                top: 10,
                bottom: 10,
                left: 10,
                right: 10,
              }}
            >
              <Text style={styles.loginText}>
                Already a partner?{' '}
                <Text style={styles.loginTextStrong}>
                  Log in
                </Text>
              </Text>
            </TouchableOpacity>
          </Animated.View>
        </Animated.View>
      </ImageBackground>
    </SafeAreaView>
  );
}

/* =========================================================
   STYLES
========================================================= */

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.greenDeep,
  },

  backgroundImage: {
    flex: 1,
  },

  backgroundImageStyle: {
    opacity: 1,
  },

  backgroundOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 54, 34, 0.48)',
  },

  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32.4,
  },

  /* -------------------------------------------------------
     MONITOR
  ------------------------------------------------------- */

  imageStage: {
    width: '100%',
    aspectRatio: 1,
    maxHeight: 310,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 21.6,
    position: 'relative',
  },

  monitorFaces: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },

  image: {
    width: '100%',
    height: '100%',
  },

  monitorFace: {
    position: 'absolute',
    backfaceVisibility: 'hidden',
  },

  /* -------------------------------------------------------
     SPLASH BACKGROUND
  ------------------------------------------------------- */

  splashContainer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 0,
  },

  goldRing: {
    position: 'absolute',
    width: 230,
    height: 230,
    borderRadius: 108.1,
    borderWidth: 1.5,
    borderColor: 'rgba(255,248,232,0.24)',
  },

  greenSplashLarge: {
    position: 'absolute',
    width: 165,
    height: 165,
    borderRadius: 78,
    backgroundColor: 'rgba(184,219,114,0.16)',
    left: '8%',
    top: '18%',
  },

  goldSplashLarge: {
    position: 'absolute',
    width: 90,
    height: 90,
    borderRadius: 42.3,
    backgroundColor: 'rgba(241,199,91,0.14)',
    right: '8%',
    bottom: '18%',
  },

  dotOne: {
    position: 'absolute',
    width: 9,
    height: 9,
    borderRadius: 4.7,
    backgroundColor: COLORS.gold,
    left: '15%',
    top: '25%',
  },

  dotTwo: {
    position: 'absolute',
    width: 5,
    height: 5,
    borderRadius: 2.8,
    backgroundColor: 'rgba(255,248,232,0.75)',
    right: '17%',
    top: '24%',
  },

  dotThree: {
    position: 'absolute',
    width: 7,
    height: 7,
    borderRadius: 3.8,
    backgroundColor: COLORS.gold,
    right: '13%',
    bottom: '29%',
  },

  dotFour: {
    position: 'absolute',
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,248,232,0.82)',
    left: '23%',
    bottom: '24%',
  },

  goldBarOne: {
    position: 'absolute',
    width: 38,
    height: 5,
    borderRadius: 9.4,
    backgroundColor: 'rgba(241,199,91,0.58)',
    left: '10%',
    bottom: '33%',
    transform: [
      {
        rotate: '-32deg',
      },
    ],
  },

  goldBarTwo: {
    position: 'absolute',
    width: 23,
    height: 4,
    borderRadius: 9.4,
    backgroundColor: 'rgba(241,199,91,0.42)',
    right: '12%',
    top: '34%',
    transform: [
      {
        rotate: '38deg',
      },
    ],
  },

  smallRing: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderRadius: 11.3,
    borderWidth: 2,
    borderColor: 'rgba(255,248,232,0.55)',
    right: '20%',
    top: '15%',
  },

  /* -------------------------------------------------------
     ROTATE HINT
  ------------------------------------------------------- */

  rotateHint: {
    position: 'absolute',
    bottom: -4,
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 10,
  },

  rotateHintText: {
    color: 'rgba(255,248,232,0.72)',
    fontSize: 9.7,
    fontWeight: '600',
    marginLeft: 4.5,
    letterSpacing: 0.3,
  },

  /* -------------------------------------------------------
     COPY
  ------------------------------------------------------- */

  copy: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    marginBottom: 23.4,
    paddingVertical: 16.2,
    paddingHorizontal: 16.2,
    borderRadius: 22.6,
    backgroundColor: 'rgba(19, 63, 39, 0.34)',
    borderWidth: 1,
    borderColor: 'rgba(255,248,232,0.14)',
  },

  eyebrowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10.8,
    paddingHorizontal: 11.7,
    paddingVertical: 6.3,
    borderRadius: 939,
    backgroundColor: 'rgba(255,248,232,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(241,199,91,0.28)',
  },

  eyebrowDot: {
    width: 6,
    height: 6,
    borderRadius: 2.8,
    backgroundColor: COLORS.gold,
    marginRight: 7.2,
  },

  eyebrowText: {
    color: COLORS.gold,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },

  title: {
    color: COLORS.cream,
    fontSize: 24.8,
    fontWeight: '800',
    textAlign: 'center',
    letterSpacing: -0.3,
    marginBottom: 9,
  },

  subtitle: {
    color: COLORS.muted,
    fontSize: 13.8,
    lineHeight: 20.7,
    textAlign: 'center',
    fontWeight: '500',
    maxWidth: 300,
  },

  /* -------------------------------------------------------
     CTA
  ------------------------------------------------------- */

  ctaArea: {
    width: '100%',
    alignItems: 'center',
  },

  applyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cream,
    paddingVertical: 13.5,
    paddingHorizontal: 36,
    borderRadius: 939,
    marginBottom: 14.4,

    shadowColor: COLORS.greenDeep,
    shadowOpacity: 0.28,
    shadowRadius: 16,
    shadowOffset: {
      width: 0,
      height: 8,
    },

    elevation: 6,
  },

  applyText: {
    color: COLORS.ink,
    fontSize: 13.8,
    fontWeight: '800',
    letterSpacing: 0.2,
  },

  loginText: {
    color: COLORS.muted,
    fontSize: 12.4,
    fontWeight: '600',
  },

  loginTextStrong: {
    color: COLORS.cream,
    fontWeight: '800',
  },
});
