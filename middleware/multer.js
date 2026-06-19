const fs = require("fs");
const path = require("path");

function getBoundary(contentType) {
  if (!contentType) return null;
  const match = contentType.match(/boundary=(?:(?:\"([^\"]+)\")|([^;]+))/i);
  return match ? (match[1] || match[2]) : null;
}

function parseHeaders(headerText) {
  const headers = {};
  headerText.split("\r\n").forEach((line) => {
    const index = line.indexOf(":");
    if (index !== -1) {
      headers[line.slice(0, index).toLowerCase()] = line.slice(index + 1).trim();
    }
  });
  return headers;
}

function parseDisposition(value) {
  const result = {};
  if (!value) return result;
  value.split(";").forEach((part) => {
    const index = part.indexOf("=");
    if (index !== -1) {
      const key = part.slice(0, index).trim();
      let val = part.slice(index + 1).trim();
      if (val.startsWith('"') && val.endsWith('"')) val = val.slice(1, -1);
      result[key] = val;
    }
  });
  return result;
}

function parseMultipart(buffer, boundary) {
  const parts = [];
  const boundaryText = "--" + boundary;
  const raw = buffer.toString("latin1");
  const blocks = raw.split(boundaryText);

  blocks.forEach((block) => {
    if (!block || block === "--\r\n" || block === "--") return;
    if (block.startsWith("\r\n")) block = block.slice(2);
    if (block.endsWith("--\r\n")) block = block.slice(0, -4);
    if (block.endsWith("--")) block = block.slice(0, -2);
    if (block.endsWith("\r\n")) block = block.slice(0, -2);

    const splitIndex = block.indexOf("\r\n\r\n");
    if (splitIndex === -1) return;

    const headerText = block.slice(0, splitIndex);
    const bodyText = block.slice(splitIndex + 4);
    const headers = parseHeaders(headerText);
    const disposition = parseDisposition(headers["content-disposition"]);

    if (!disposition.name) return;

    parts.push({
      name: disposition.name,
      filename: disposition.filename,
      mimetype: headers["content-type"] || "application/octet-stream",
      data: Buffer.from(bodyText, "latin1")
    });
  });

  return parts;
}

function diskStorage(options) {
  return options;
}

function createUploader(options = {}) {
  const storage = options.storage || {};
  const fileFilter = options.fileFilter;

  return {
    single(fieldName) {
      return function offlineUpload(req, res, next) {
        const contentType = req.headers["content-type"] || "";

        if (!contentType.includes("multipart/form-data")) {
          req.file = undefined;
          return next();
        }

        const boundary = getBoundary(contentType);
        if (!boundary) return next(new Error("Upload boundary missing"));

        const chunks = [];
        req.on("data", (chunk) => chunks.push(chunk));
        req.on("error", next);
        req.on("end", () => {
          try {
            const parts = parseMultipart(Buffer.concat(chunks), boundary);
            req.body = req.body || {};
            req.file = undefined;

            const selectedFile = parts.find((part) => part.name === fieldName && part.filename);

            parts.forEach((part) => {
              if (!part.filename) {
                req.body[part.name] = part.data.toString("utf8");
              }
            });

            if (!selectedFile) return next();

            const file = {
              fieldname: selectedFile.name,
              originalname: path.basename(selectedFile.filename),
              encoding: "7bit",
              mimetype: selectedFile.mimetype,
              buffer: selectedFile.data,
              size: selectedFile.data.length
            };

            const saveFile = () => {
              const destination = storage.destination || ((request, uploadedFile, cb) => cb(null, path.join(process.cwd(), "public/uploads")));
              const filename = storage.filename || ((request, uploadedFile, cb) => cb(null, Date.now() + path.extname(uploadedFile.originalname)));

              destination(req, file, (destError, uploadPath) => {
                if (destError) return next(destError);
                fs.mkdirSync(uploadPath, { recursive: true });

                filename(req, file, (nameError, fileName) => {
                  if (nameError) return next(nameError);
                  const finalName = path.basename(fileName);
                  const fullPath = path.join(uploadPath, finalName);

                  fs.writeFileSync(fullPath, file.buffer);
                  req.file = {
                    ...file,
                    destination: uploadPath,
                    filename: finalName,
                    path: fullPath
                  };
                  next();
                });
              });
            };

            if (typeof fileFilter === "function") {
              return fileFilter(req, file, (filterError, allowed) => {
                if (filterError) return next(filterError);
                if (allowed === false) return next();
                saveFile();
              });
            }

            saveFile();
          } catch (error) {
            next(error);
          }
        });
      };
    }
  };
}

createUploader.diskStorage = diskStorage;

module.exports = createUploader;
