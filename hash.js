const crypto = require("crypto");
const salt = crypto.randomBytes(16).toString("hex");
const pass = require("fs").readFileSync(0, "utf8").trim();
if (pass.length < 14) throw Error("Usa 14 caracteres o más");
console.log(
  salt +
    "." +
    crypto
      .scryptSync(pass, salt, 64, { N: 131072, maxmem: 256 * 1024 * 1024 })
      .toString("hex"),
);
