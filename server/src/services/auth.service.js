const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { jwtSecret, jwtExpiresIn } = require('../config/env');

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, jwtSecret, { expiresIn: jwtExpiresIn });
}

function comparePassword(plain, hash) {
  return bcrypt.compare(plain, hash);
}

function hashPassword(plain) {
  return bcrypt.hash(plain, 10);
}

module.exports = { signToken, comparePassword, hashPassword };
