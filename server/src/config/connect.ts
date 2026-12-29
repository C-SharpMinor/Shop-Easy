import mongoose from "mongoose";


export const connectDB = async () => {
    const MONGO_URI = process.env.MONGO_URI;
	if (!MONGO_URI) {
		throw new Error("Your connection string is empty");
	}

	try {
		await mongoose.connect(MONGO_URI);
        console.log("Connected to DB...")
	} catch (error) {
		console.log(error);
		process.exit(1);
	}
};
