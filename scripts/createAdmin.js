
import "dotenv/config";
import mongoose from "mongoose";

import connectDB from "../config/db.js";
import User from "../models/userModel.js";

const createAdmin = async () => {
  try {
    const email = process.argv[2]?.trim().toLowerCase();

    if (!email) {
      throw new Error(
        "Email required. Usage: node scripts/createAdmin.js user@example.com"
      );
    }

    await connectDB();

    const user = await User.findOne({ email });

    if (!user) {
      throw new Error(
        "User not found. Register this user first, then run the script."
      );
    }

    if (user.role === "Admin") {
      console.log(`${user.email} is already an Admin.`);
      return;
    }

    user.role = "Admin";
    await user.save();

    console.log(`Admin role assigned successfully to ${user.email}`);
  } catch (error) {
    console.error("Admin setup failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

createAdmin();
