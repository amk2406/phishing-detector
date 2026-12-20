const path = require('path');
module.exports = function i(res, res, next) {
    try {
        res.status(200).sendFile(path.resolve('public', 'index.html'))
    } catch (error) {
        next(error)
    }
}