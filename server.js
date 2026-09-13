const express = require("express");
const nodemailer = require("nodemailer");
const path = require("path");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3000;

// Permitir recibir datos JSON
app.use(express.json());

// Servir los archivos de la carpeta public
app.use(express.static(path.join(__dirname, "public")));

// =========================================
// CONFIGURACIÓN DEL SERVICIO DE CORREO
// =========================================

const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD
    }
});

// =========================================
// RUTA PARA RECIBIR UBICACIÓN + CASA
// =========================================

app.post("/api/location", async (req, res) => {

    try {

        const {
            latitude,
            longitude,
            accuracy,
            house
        } = req.body;

        // =========================================
        // VALIDAR DATOS RECIBIDOS
        // =========================================

        if (
            typeof latitude !== "number" ||
            typeof longitude !== "number" ||
            typeof house !== "string" ||
            house.trim() === ""
        ) {

            return res.status(400).json({
                success: false,
                message: "Los datos recibidos no son válidos."
            });
        }

        // =========================================
        // MOSTRAR INFORMACIÓN EN CONSOLA
        // =========================================

        console.log("=================================");
        console.log("Nueva participación");
        console.log("Casa:", house);
        console.log("Latitud:", latitude);
        console.log("Longitud:", longitude);
        console.log("Precisión:", accuracy, "metros");
        console.log("=================================");

        // =========================================
        // ENVIAR CORREO
        // =========================================

        await transporter.sendMail({

            from: process.env.EMAIL_USER,

            to: process.env.EMAIL_TO,

            subject: `Sombrero Seleccionador - ${house}`,

            text: `
Nueva participación en el Sombrero Seleccionador.

=================================
CASA DE HOGWARTS
=================================

${house}


=================================
UBICACIÓN
=================================

Latitud:
${latitude}

Longitud:
${longitude}

Precisión aproximada:
${accuracy} metros


=================================
VER UBICACIÓN
=================================

https://www.google.com/maps?q=${latitude},${longitude}
`
        });

        console.log("Correo enviado correctamente.");

        // =========================================
        // RESPUESTA AL NAVEGADOR
        // =========================================

        res.json({
            success: true,
            message: "Ubicación y resultado enviados correctamente."
        });

    } catch (error) {

        console.error("Error:", error);

        res.status(500).json({
            success: false,
            message: "Ocurrió un error al procesar la información."
        });
    }
});

// =========================================
// INICIAR SERVIDOR
// =========================================

app.listen(PORT, "0.0.0.0", () => {

    console.log("=================================");
    console.log("Sombrero Seleccionador");
    console.log(`Servidor: http://localhost:${PORT}`);
    console.log("=================================");

});