import mongoose from "mongoose";
import dotenv from "dotenv";
dotenv.config();
// removed self-import: import connectDB from './config/connectDB.js'

if(!process.env.MONGODB_URI){
    throw new Error("Please provide MONGODB_URI in .env file"

        )
    }

async function connectDB() {
    try {
        await mongoose.connect(process.env.MONGODB_URI, {
            useNewUrlParser: true,
            useUnifiedTopology: true,
        });
        console.log("MongoDB connected successfully");
    } catch (error) {
        console.error("MongoDB connection error:", error);
        process.exit(1);
    }
}

export default connectDB;