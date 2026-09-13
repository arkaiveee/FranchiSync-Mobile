# Farm2Table - Fresh Farm Products App

A beautiful and elegant React Native (Expo) app for connecting local farmers with customers. Buy fresh farm products directly from farmers to your table.

## 🌟 Features

### Complete UI Implementation
✅ **Splash Screen** - Welcome screen with branding
✅ **Login Screen** - User authentication with gradient design
✅ **Home Screen** - Product categories and listings
✅ **Product Details** - Detailed view with reviews and ratings
✅ **Shopping Cart** - Manage cart items with quantity controls
✅ **Checkout** - Address selection and payment options
✅ **Order Details** - Track order status with timeline
✅ **Live Tracking** - Real-time delivery tracking with map
✅ **Orders List** - View all orders with filter tabs
✅ **Messages** - Chat with farmers and delivery drivers
✅ **Bottom Tab Navigation** - Easy navigation between screens

### Design Highlights
- 🎨 Modern, clean, and elegant UI
- 🌈 Beautiful gradient backgrounds
- ✨ Smooth animations and transitions
- 📱 Fully responsive design
- 🎯 Intuitive user experience
- 🖼️ Emoji placeholders for images (easy to replace)

## 📦 Installation

### Prerequisites
- Node.js (v14 or higher)
- npm or yarn
- Expo CLI (install with: `npm install -g expo-cli`)
- Expo Go app on your phone (optional)

### Setup Steps

1. **Install Dependencies**
   ```bash
   cd farm2table
   npm install
   ```

2. **Start the Development Server**
   ```bash
   npm start
   ```
   or
   ```bash
   expo start
   ```

3. **Run on Device**
   - **Android**: Press `a` in the terminal or scan QR code with Expo Go
   - **iOS**: Press `i` in the terminal or scan QR code with Camera app
   - **Web**: Press `w` in the terminal

## 📱 Screens Overview

### 1. Splash Screen
- Welcome screen with Farm2Table branding
- Get Started button to proceed to login

### 2. Login Screen
- Email and password inputs
- Beautiful gradient background
- Sign up option
- Forgot password link

### 3. Home Screen
- Product categories (All, Vegetables, Fruits, Grains)
- Product grid with images and prices
- Search functionality
- Shopping cart badge
- Add to cart buttons

### 4. Product Details
- Large product image
- Ratings and reviews section
- Product information tabs (Details/Reviews)
- Similar products carousel
- Quantity selector
- Add to cart action

### 5. Shopping Cart
- List of cart items
- Quantity adjustment (+/-)
- Remove item option
- Total amount calculation
- Checkout button

### 6. Checkout
- Map preview of delivery location
- Address selection
- Payment method selection (Mobile Money, Card)
- Total amount display
- Place order button

### 7. Order Details
- Order status timeline
- Product list with images
- Time stamps for each status
- Location map and live tracking buttons

### 8. Tracking Screen
- Delivery route map
- Driver information with avatar
- Contact buttons (Call/Chat)
- Current location indicator
- Live tracking status

### 9. Orders Screen
- Filter tabs (All, Pending, Processing)
- Order history with images
- Order status badges
- Date and price information

### 10. Messages Screen
- Chat list with farmers/drivers
- Unread message badges
- Filter tabs (All, Unread, Read)
- User avatars
- Timestamps

## 🎨 Customization

### Replace Emoji Images
The app uses emoji placeholders (🥑, 🍅, etc.) for product images. To replace them with real images:

1. Add your images to an `assets/images` folder
2. Update the `image` property in each product object from emoji to:
   ```javascript
   image: require('../assets/images/avocado.png')
   ```
3. Replace the `<Text style={styles.productImage}>` with:
   ```javascript
   <Image source={product.image} style={styles.productImage} />
   ```

### Change Colors
Main color scheme is defined with these hex codes:
- Primary Green: `#2d6a4f`
- Light Green: `#52b788`
- Background: `#f8faf9`
- Text: `#1a1a1a`

Search and replace these values to customize your color scheme.

### Modify Fonts
To use custom fonts (like Montserrat):
1. Add font files to `assets/fonts`
2. Load them with `expo-font`
3. Update `fontFamily` in StyleSheet

## 🔧 Technologies Used

- **React Native** - Mobile framework
- **Expo** - Development platform
- **React Navigation** - Navigation system
- **Expo Linear Gradient** - Gradient backgrounds
- **Expo Vector Icons** - Icon library

## 📝 Notes

- All screens are connected with navigation
- Bottom tabs include: Home, Wishlist, Orders, Messages, Profile
- Smooth animations throughout the app
- Production-ready code structure
- Clean and maintainable code

## 🚀 Next Steps

1. Replace emoji placeholders with real product images
2. Connect to backend API for real data
3. Implement authentication logic
4. Add real map integration (Google Maps/Mapbox)
5. Implement payment gateway
6. Add push notifications
7. Implement real-time chat functionality

## 📄 License

This is a sample project for demonstration purposes.

---

**Created with ❤️ for Farm2Table**

Para sa mga tanong, mag-upload ka lang ng new images at tutulungan kita i-integrate! 🌾
