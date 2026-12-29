import express from 'express'
import dotenv from 'dotenv'
import cors from 'cors'
import { connectDB } from './config/connect.js'

dotenv.config()

const app = express()

app.use(express.json())
app.use(cors())

app.get('/api/health', (req, res)=>{
    res.json({message:"Shop-Easy server running"})
})

const PORT = process.env.PORT


const startServer = async ()=>{
    await connectDB()
    app.listen(PORT, ()=>{
        console.log(`Server is listening on port ${PORT}`)
    })
    
}

startServer()