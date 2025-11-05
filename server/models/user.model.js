import mongoose from "mongoose";

const userSchema = mongoose.Schema({
    username: {
        type: String,
        required: [true, "Username is required"],
        unique: true,
    },
    firstName: {
        type: String,
        required: [true, "First name is required"],
    },
    lastName: {
        type: String,
        required: [true, "Last name is required"], 
    },
    // full display name (keeps a single field for convenience). It's kept in sync by controllers.
    name: {
        type: String,
        default: ''
    },
    email: {
        type: String,
        required: [true, "Email is required"],
        unique: true,
        match: [/\S+@\S+\.\S+/, "Please use a valid email address"],
    },
    password: {
        type: String,
        required: [true, "Password is required"],
        minLength: [6, "Password must be at least 6 characters long"],
    },
    avatar: {
        type: String,
        default: "",
    },
    // top/banner image for user profile
    banner: {
        type: String,
        default: "",
    },
    phone: {
        type: String,
        default: "",
    },
    address: {
        type: String,
        default: "",
    },
    gender: {
        type: String,
        enum: ["male", "female", "other"],
        default: "other",
    },
    dateofBirth: {
        type: Date,
    },
    verify_email: {
        type: Boolean,
        default: false,
    },
    access_token: {
        type: String,
        default: "",
    },
    refresh_token: {
        type: String,
        default: "",
    },
    last_login: {
        type: Date,
        default: "",
    },
    status: {
        type: String,
        enum: ["Active", "Inactive", "Suspended", "Deleted"],
        default: "Inactive",
    },
    address_details: [{
        type: mongoose.Schema.ObjectId,
        ref: "Address",
    }],
    shopping_cart: [{
        type: mongoose.Schema.ObjectId,
        ref: "cartProduct"
    }],
    orderHistory: [
        {
            type: mongoose.Schema.ObjectId,
            ref: "order"
        }],
    otp: {
        type: String,
    },
    otpExpiry: {
        type: Date,
    },
    // source of the most recent reset request (e.g., 'forgot' or 'account') and its expiry
    resetSource: {
        type: String,
        default: null,
    },
    resetSourceExpiry: {
        type: Date,
        default: null,
    },
    // timestamp of last time the user requested a password reset email
    lastResetRequest: {
        type: Date,
        default: null,
    },
    // timestamp of last time the password was changed
    lastPasswordChange: {
        type: Date,
        default: null,
    },
    role: {
        type: String,
        enum: ["user", "admin", "Product Manager", "Order Manager", "Delivery Manager", "Finance Manager", "Customer Service Manager", "Human Resource Manager"],
        default: "user",
    },
    dashboardData: {
        budgetTotal: { type: Number, default: 200 },
        groceryList: { type: Array, default: [] },
        selectedMonth: { type: String, default: '' },
        expenseCategories: { type: Array, default: [
            { id: 1, name: 'Fruits & Vegetables', amount: 0 },
            { id: 2, name: 'Meat & Seafood', amount: 0 },
            { id: 3, name: 'Dairy & Eggs', amount: 0 },
            { id: 4, name: 'Snacks & Drinks', amount: 0 },
            { id: 5, name: 'Household Essentials', amount: 0 },
            { id: 6, name: 'Others', amount: 0 }
        ] },
        transactions: { type: Array, default: [] }
    }
}, { timestamps: true });

const UserModel = mongoose.model("User", userSchema);

export default UserModel;