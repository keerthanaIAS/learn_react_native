const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const mongoose = require('mongoose');
const { Expo } = require('expo-server-sdk');
const expo = new Expo();

require('dotenv').config();

// 1. Connect to MongoDB (replace with your local or MongoDB Atlas URI)
mongoose.set('bufferCommands', false);

mongoose.connection.on('error', (err) => {
    console.error('MongoDB connection error:', err.message);
});

mongoose.connection.on('disconnected', () => {
    console.warn('MongoDB disconnected — /api/forms will return 503 until reconnected');
});

mongoose
    .connect('mongodb+srv://vashithag:vJ8VrjL23NzYlBGF@lp-test.q3dekzg.mongodb.net/offline-db-test', {
        serverSelectionTimeoutMS: 5000,
    })
    .then(() => console.log('MongoDB connected'))
    .catch((err) => console.error('MongoDB error:', err.message));

const Razorpay = require('razorpay');
const crypto = require('crypto');
const http = require('http');
const { Server } = require('socket.io');
const setupWebRTC = require('./webrtc-signaling');

const app = express();

const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: '*',
    },
});

setupWebRTC(io);

// io.on('connection', (socket) => {
//   console.log('Client connected:', socket.id);

//   socket.on('disconnect', () => {
//     console.log('Client disconnected:', socket.id);
//   });
// });

const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET
});

// Temporary payment order storage
const paymentOrders = new Map();

// 2. Define MongoDB Schema (clientId prevents duplicate records on retry)
const FormSchema = new mongoose.Schema({
    clientId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    email: { type: String, default: '' },
    createdAt: { type: String },
});

const FormModel = mongoose.model('Form', FormSchema);

app.use(cors());
app.use(express.json());

// Temporary in-memory student data
let students = [
    {
        id: 1,
        name: 'Shiv',
        age: 31,
        course: 'React Native'
    },
    {
        id: 2,
        name: 'Vikram',
        age: 32,
        course: 'Node.js'
    },
    {
        id: 3,
        name: 'Vishnu',
        age: 30,
        course: 'React'
    },
];

// Temporary OTP storage
const otpStorage = new Map();

// Create uploads folder if it doesn't exist
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir);
}

// 2. Configure Multer Storage
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        // Save as: timestamp_originalname
        cb(null, Date.now() + '_' + file.originalname);
    }
});
const upload = multer({ storage });

// Temporary in-memory push token storage: Map<mobile, Set<expoPushToken>>
const userPushTokens = new Map();

// Helper function to send push messages via Expo
async function sendExpoMessages(tokens, title, body, data = {}) {
    const messages = [];

    for (const token of tokens) {
        if (!Expo.isExpoPushToken(token)) {
            console.warn(`Invalid Expo push token skipped: ${token}`);
            continue;
        }
        messages.push({
            to: token,
            sound: 'default',
            title,
            body,
            data,
        });
    }

    const chunks = expo.chunkPushNotifications(messages);
    const tickets = [];

    for (const chunk of chunks) {
        try {
            const ticketChunk = await expo.sendPushNotificationsAsync(chunk);
            tickets.push(...ticketChunk);
        } catch (error) {
            console.error('Error sending push notification chunk:', error);
        }
    }

    return tickets;
}

// 1. REGISTER PUSH TOKEN (Call this right after /verify-otp succeeds)
app.post('/register-token', (req, res) => {
    const { mobile, expoPushToken } = req.body;

    if (!mobile || !expoPushToken) {
        return res.status(400).json({
            success: false,
            message: 'mobile and expoPushToken are required',
        });
    }

    if (!Expo.isExpoPushToken(expoPushToken)) {
        return res.status(400).json({
            success: false,
            message: 'Invalid Expo push token format',
        });
    }

    if (!userPushTokens.has(mobile)) {
        userPushTokens.set(mobile, new Set());
    }
    userPushTokens.get(mobile).add(expoPushToken);

    console.log(`Registered token for ${mobile}:`, expoPushToken);

    res.json({
        success: true,
        message: 'Push token registered successfully',
    });
});

// 2. SEND NOTIFICATION TO ALL LOGGED-IN USERS
app.post('/notify-all', async (req, res) => {
    const { title, body, data } = req.body;

    if (!title || !body) {
        return res.status(400).json({
            success: false,
            message: 'title and body are required',
        });
    }

    // Collect all unique tokens across all users
    const allTokens = new Set();
    for (const tokenSet of userPushTokens.values()) {
        for (const token of tokenSet) {
            allTokens.add(token);
        }
    }

    if (allTokens.size === 0) {
        return res.status(404).json({
            success: false,
            message: 'No registered devices found',
        });
    }

    const tickets = await sendExpoMessages([...allTokens], title, body, data);

    res.json({
        success: true,
        sentToCount: allTokens.size,
        tickets,
    });
});

// 3. SEND NOTIFICATION TO A SPECIFIC USER BY MOBILE NUMBER
app.post('/notify-user/:mobile', async (req, res) => {
    const { mobile } = req.params;
    const { title, body, data } = req.body;

    if (!title || !body) {
        return res.status(400).json({
            success: false,
            message: 'title and body are required',
        });
    }

    const tokenSet = userPushTokens.get(mobile);

    if (!tokenSet || tokenSet.size === 0) {
        return res.status(404).json({
            success: false,
            message: `No active devices found for mobile ${mobile}`,
        });
    }

    const tickets = await sendExpoMessages([...tokenSet], title, body, data);

    res.json({
        success: true,
        mobile,
        tickets,
    });
});

// Home API
app.get('/', (req, res) => {
    res.send('Student Management Backend Running!');
});

// GET - All students
app.get('/students', (req, res) => {
    res.json(students);
});

// GET - Student by ID
app.get('/students/:id', (req, res) => {
    const student = students.find(
        s => s.id === Number(req.params.id)
    );

    if (!student) {
        return res.status(404).json({
            message: 'Student not found'
        });
    }

    res.json(student);
});

// POST - Add student
app.post('/students', (req, res) => {
    const { name, age, course } = req.body;

    if (
        typeof name !== 'string' || !name.trim() ||
        !Number.isInteger(Number(age)) ||
        Number(age) <= 0 ||
        typeof course !== 'string' || !course.trim()
    ) {
        return res.status(400).json({
            message: 'Valid name, age and course are required'
        });
    }

    const newStudent = {
        id: Date.now(),
        name: name.trim(),
        age: Number(age),
        course: course.trim()
    };

    students.push(newStudent);

    res.status(201).json({
        message: 'Student added successfully',
        student: newStudent
    });
});

// PUT - Update student
app.put('/students/:id', (req, res) => {
    const id = Number(req.params.id);

    const student = students.find(s => s.id === id);

    if (!student) {
        return res.status(404).json({
            message: 'Student not found'
        });
    }

    const { name, age, course } = req.body;

    if (
        typeof name !== 'string' || !name.trim() ||
        !Number.isInteger(Number(age)) ||
        Number(age) <= 0 ||
        typeof course !== 'string' || !course.trim()
    ) {
        return res.status(400).json({
            message: 'Valid name, age and course are required'
        });
    }

    student.name = name.trim();
    student.age = Number(age);
    student.course = course.trim();

    res.json({
        message: 'Student updated successfully',
        student
    });
});

// DELETE - Remove student
app.delete('/students/:id', (req, res) => {
    const id = Number(req.params.id);

    const studentIndex = students.findIndex(
        s => s.id === id
    );

    if (studentIndex === -1) {
        return res.status(404).json({
            message: 'Student not found'
        });
    }

    const deletedStudent = students.splice(studentIndex, 1)[0];

    res.json({
        message: 'Student deleted successfully',
        student: deletedStudent
    });
});

// Send OTP
app.post('/send-otp', (req, res) => {
    const { mobile } = req.body;

    if (!mobile || !/^[6-9]\d{9}$/.test(mobile)) {
        return res.status(400).json({
            success: false,
            message: 'Enter a valid 10-digit mobile number'
        });
    }

    // Generate random 6-digit OTP
    const otp = String(
        Math.floor(100000 + Math.random() * 900000)
    );

    // Store OTP with expiry
    otpStorage.set(mobile, {
        otp,
        expiresAt: Date.now() + 5 * 60 * 1000,
        createdAt: Date.now(),
        attempts: 0
    });

    console.log(`Demo OTP for ${mobile}: ${otp}`);

    res.json({
        success: true,
        message: 'Demo OTP generated successfully',
        demoOtp: otp,
        expiresIn: 300
    });
});

// Verify OTP
app.post('/verify-otp', (req, res) => {
    const { mobile, otp } = req.body;

    if (!mobile || !otp) {
        return res.status(400).json({
            success: false,
            message: 'Mobile number and OTP are required'
        });
    }

    const savedOtp = otpStorage.get(mobile);

    if (!savedOtp) {
        return res.status(400).json({
            success: false,
            message: 'Please generate OTP first'
        });
    }

    if (Date.now() > savedOtp.expiresAt) {
        otpStorage.delete(mobile);

        return res.status(400).json({
            success: false,
            message: 'OTP expired. Please request a new OTP'
        });
    }

    if (savedOtp.attempts >= 5) {
        otpStorage.delete(mobile);

        return res.status(429).json({
            success: false,
            message: 'Too many incorrect attempts. Request a new OTP'
        });
    }

    if (String(otp) !== savedOtp.otp) {
        savedOtp.attempts++;

        return res.status(400).json({
            success: false,
            message: 'Incorrect OTP',
            attemptsRemaining: 5 - savedOtp.attempts
        });
    }

    // OTP successfully verified
    otpStorage.delete(mobile);

    res.json({
        success: true,
        verified: true,
        message: 'Mobile number verified successfully!'
    });
});

// Resend OTP
app.post('/resend-otp', (req, res) => {
    const { mobile } = req.body;

    if (!mobile || !/^[6-9]\d{9}$/.test(mobile)) {
        return res.status(400).json({
            success: false,
            message: 'Invalid mobile number'
        });
    }

    const savedOtp = otpStorage.get(mobile);

    if (savedOtp && Date.now() - (savedOtp.createdAt || 0) < 60000) {
        return res.status(429).json({
            success: false,
            message: 'Please wait before requesting another OTP'
        });
    }

    const otp = String(
        Math.floor(100000 + Math.random() * 900000)
    );

    otpStorage.set(mobile, {
        otp,
        expiresAt: Date.now() + 5 * 60 * 1000,
        createdAt: Date.now(),
        attempts: 0
    });

    console.log(`New demo OTP for ${mobile}: ${otp}`);

    res.json({
        success: true,
        message: 'New demo OTP generated',
        demoOtp: otp,
        expiresIn: 300
    });
});

// 1. FILE DOWNLOAD ENDPOINT
app.get('/download-sample', (req, res) => {
    // Create a dummy text file to download
    const fileContent = "Hello! This is a sample file downloaded from your Node.js backend.";
    const filePath = path.join(__dirname, 'sample.txt');

    fs.writeFileSync(filePath, fileContent);
    res.download(filePath, 'student_sample.txt', (err) => {
        if (err) console.log(err);
        fs.unlinkSync(filePath); // Delete file after sending
    });
});

// 2. FILE UPLOAD ENDPOINT
app.post('/upload', upload.single('file'), (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: "No file received" });
        }
        console.log('File uploaded successfully:', req.file.filename);

        res.json({
            success: true,
            message: `File uploaded successfully! Saved as ${req.file.filename}`
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: "Upload failed" });
    }
});

// CREATE RAZORPAY ORDER
app.post('/create-payment-order', async (req, res) => {
    try {
        const amount = 50000; // ₹500 in paise

        const order = await razorpay.orders.create({
            amount,
            currency: 'INR',
            receipt: `receipt_${Date.now()}`
        });

        paymentOrders.set(order.id, {
            orderId: order.id,
            amount: order.amount,
            currency: order.currency,
            status: 'created'
        });

        res.status(201).json({
            success: true,
            orderId: order.id,
            amount: order.amount,
            currency: order.currency,
            keyId: process.env.RAZORPAY_KEY_ID
        });

    } catch (error) {
        console.error('Razorpay order creation error:', error);

        res.status(500).json({
            success: false,
            message: 'Unable to create payment order'
        });
    }
});

// VERIFY RAZORPAY PAYMENT
app.post('/verify-payment', async (req, res) => {
    try {
        const {
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature
        } = req.body;

        if (
            !razorpay_order_id ||
            !razorpay_payment_id ||
            !razorpay_signature
        ) {
            return res.status(400).json({
                success: false,
                message: 'Payment verification details are required'
            });
        }
        console.log('[verify-payment] Received:', {
            orderId: razorpay_order_id,
            paymentId: razorpay_payment_id,
            hasSignature: Boolean(razorpay_signature)
        });

        // Retrieve the original order from backend memory.
        const savedOrder = paymentOrders.get(razorpay_order_id);

        if (!savedOrder) {
            return res.status(404).json({
                success: false,
                message: 'Order not found'
            });
        }

        // Generate the expected signature on the backend.
        const expectedSignature = crypto
            .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
            .update(`${savedOrder.orderId}|${razorpay_payment_id}`)
            .digest('hex');

        const expectedBuffer = Buffer.from(expectedSignature, 'hex');
        const receivedBuffer = Buffer.from(razorpay_signature, 'hex');

        const signatureIsValid =
            expectedBuffer.length === receivedBuffer.length &&
            crypto.timingSafeEqual(expectedBuffer, receivedBuffer);

        if (!signatureIsValid) {
            return res.status(400).json({
                success: false,
                message: 'Invalid payment signature'
            });
        }

        // Confirm the payment details directly with Razorpay.
        const payment = await razorpay.payments.fetch(
            razorpay_payment_id
        );

        if (
            payment.order_id !== savedOrder.orderId ||
            payment.amount !== savedOrder.amount ||
            payment.currency !== savedOrder.currency
        ) {
            return res.status(400).json({
                success: false,
                message: 'Payment details do not match the order'
            });
        }

        savedOrder.status = payment.status;
        savedOrder.paymentId = razorpay_payment_id;

        if (payment.status !== 'captured') {
            return res.json({
                success: true,
                verified: true,
                status: payment.status,
                message: 'Payment verified but not yet captured'
            });
        }

        return res.json({
            success: true,
            verified: true,
            status: 'captured',
            message: 'Payment successful'
        });

    } catch (error) {
        console.error('Payment verification error:', error);

        return res.status(500).json({
            success: false,
            message: 'Payment verification failed'
        });
    }
});

app.post('/send-socket-message', (req, res) => {
    const message = req.body.message || 'Hello from server!';

    io.emit('server-message', message);

    res.json({
        success: true,
        message: 'Message sent through Socket.IO',
    });
});

// Health check endpoint so the app can verify server + MongoDB readiness quickly
app.get('/api/health', (_req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    return res.status(dbReady ? 200 : 503).json({
        ok: dbReady,
        dbConnected: dbReady,
    });
});

// 3. POST API Endpoint called by online submit & syncToBackendApi()
app.post('/api/forms', async (req, res) => {
    try {
        if (mongoose.connection.readyState !== 1) {
            return res.status(503).json({
                success: false,
                error: 'MongoDB is currently unavailable',
            });
        }

        const { clientId, name, email, createdAt } = req.body || {};
        const trimmedName = typeof name === 'string' ? name.trim() : '';

        if (!clientId || !trimmedName) {
            return res.status(400).json({ error: 'clientId and name are required' });
        }

        // Upsert by clientId so retrying after a dropped connection never duplicates data
        const savedDoc = await FormModel.findOneAndUpdate(
            { clientId },
            {
                clientId,
                name: trimmedName,
                email: typeof email === 'string' ? email.trim() : '',
                createdAt: createdAt || new Date().toISOString(),
            },
            { upsert: true, new: true }
        );

        return res.status(200).json({ success: true, data: savedDoc });
    } catch (error) {
        console.error('Save error:', error);
        return res.status(500).json({ error: 'Failed to save form in MongoDB' });
    }
});

// GET endpoint to retrieve saved records safely without crashing when DB is offline
app.get('/api/forms', async (_req, res) => {
    try {
        if (mongoose.connection.readyState !== 1) {
            return res.status(503).json({
                success: false,
                error: 'MongoDB is currently unavailable',
            });
        }

        const all = await FormModel.find().sort({ _id: -1 }).lean();
        return res.json(all);
    } catch (error) {
        console.error('Fetch forms error:', error);
        return res.status(500).json({ error: 'Failed to fetch forms from MongoDB' });
    }
});

// UPDATE an existing form record by clientId (or Mongo _id)
app.put('/api/forms/:clientId', async (req, res) => {
    try {
        const { clientId } = req.params;
        const { name, email, updatedAt } = req.body;

        if (!name || !String(name).trim()) {
            return res.status(400).json({ message: 'Name is required' });
        }

        const updated = await FormModel.findOneAndUpdate(
            { clientId },
            {
                $set: {
                    name: String(name).trim(),
                    email: email ? String(email).trim() : '',
                    updatedAt: updatedAt || new Date().toISOString(),
                },
            },
            { new: true, upsert: true }
        );

        return res.json({ success: true, record: updated });
    } catch (err) {
        console.error('PUT /api/forms error:', err);
        return res.status(500).json({ message: 'Failed to update form' });
    }
});

// DELETE a form record by clientId (idempotent: succeeds even if already deleted)
app.delete('/api/forms/:clientId', async (req, res) => {
    try {
        const { clientId } = req.params;
        await FormModel.findOneAndDelete({ clientId });
        return res.json({ success: true, deletedClientId: clientId });
    } catch (err) {
        console.error('DELETE /api/forms error:', err);
        return res.status(500).json({ message: 'Failed to delete form' });
    }
});

const PORT = 3000;

server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running at ${PORT}`);
});
