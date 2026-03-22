const express = require("express")
const Razorpay = require("razorpay")
const crypto = require("crypto")
const cors = require("cors")
const bodyParser = require("body-parser")

const app = express()
app.use(cors())
app.use(bodyParser.json())

const razorpay = new Razorpay({
    key_id: "rzp_live_SOexkv1hAx5mJG",
    key_secret: "8ueN9x1ot6Y1VxRagwQHaOgi"
})

/* CREATE ORDER */

app.post("/create-order", async (req,res)=>{

    try {
        const amount = req.body.amount

        const options = {
            amount: amount * 100, // razorpay expects amount in paise
            currency: "INR",
            receipt: "order_rcpt_" + Date.now()
        }

        const order = await razorpay.orders.create(options)
        res.json(order)
    } catch (error) {
        console.error("Error creating order:", error);
        res.status(500).send(error);
    }

})

/* VERIFY PAYMENT */

app.post("/verify-payment",(req,res)=>{

    const {
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature
    } = req.body

    const body = razorpay_order_id + "|" + razorpay_payment_id

    const expectedSignature = crypto
        .createHmac("sha256","8ueN9x1ot6Y1VxRagwQHaOgi")
        .update(body)
        .digest("hex")

    if(expectedSignature === razorpay_signature){
        res.json({success:true})
    }else{
        res.json({success:false})
    }

})

const PORT = 5000;
app.listen(PORT,()=>console.log(`Server running on port ${PORT}`))
