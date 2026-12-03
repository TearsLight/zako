(function () {
  "use strict";
  var editor,
    disabled = false,
    settingValue = false;
  var uploads = new Map(),
    nextUpload = 0;
  var fileInput = document.getElementById("image-file");
  function send(message) {
    parent.postMessage(
      Object.assign({ channel: "zako-editor" }, message),
      location.origin,
    );
  }
  function pickImage() {
    if (!disabled) fileInput.click();
  }
  function queue(files) {
    if (!editor || disabled) return;
    Array.from(files)
      .filter(function (file) {
        return file.type.indexOf("image/") === 0;
      })
      .forEach(function (file) {
        var id = "upload-" + Date.now() + "-" + ++nextUpload;
        var bookmark = editor.cm.setBookmark(editor.cm.getCursor());
        uploads.set(id, {
          bookmark: bookmark,
          alt: file.name.replace(/\.[^.]+$/, "") || "图片",
        });
        send({ type: "upload", id: id, file: file });
      });
  }
  editor = editormd("editor", {
    width: "100%",
    height: "100%",
    path: "/vendor/editor-md/lib/",
    watch: false,
    htmlDecode: false,
    saveHTMLToTextarea: false,
    autoFocus: false,
    toolbarAutoFixed: false,
    placeholder: "在这里写下你的文章，或直接粘贴图片…",
    fontSize: "15px",
    lineWrapping: true,
    previewCodeHighlight: false,
    taskList: true,
    disabledKeyMaps: [
      "F9",
      "F10",
      "F11",
      "Shift-Ctrl-Alt-I",
      "Shift-Ctrl-L",
      "Shift-Ctrl-T",
      "Shift-Alt-H",
    ],
    toolbarIcons: function () {
      return [
        "undo",
        "redo",
        "|",
        "h1",
        "h2",
        "h3",
        "bold",
        "italic",
        "del",
        "|",
        "quote",
        "list-ul",
        "list-ol",
        "code",
        "preformatted-text",
        "link",
        "table",
        "uploadimage",
      ];
    },
    toolbarIconsClass: { uploadimage: "fa-image" },
    toolbarTitles: { uploadimage: "上传图片" },
    toolbarHandlers: {
      uploadimage: pickImage,
      link: function () {
        this.cm.replaceSelection("[链接文字](https://)");
        this.cm.focus();
      },
      table: function () {
        this.cm.replaceSelection(
          "\n| 标题 | 标题 |\n| --- | --- |\n| 内容 | 内容 |\n",
        );
        this.cm.focus();
      },
    },
    onload: function () {
      editor = this;
      this.cm.getInputField().setAttribute("aria-label", "Markdown 正文");
      this.cm.on("change", function () {
        if (!settingValue)
          send({ type: "change", value: editor.cm.getValue() });
      });
      this.cm.addKeyMap({
        "Ctrl-S": function () {
          send({ type: "save" });
        },
        "Cmd-S": function () {
          send({ type: "save" });
        },
      });
      document.querySelectorAll(".editormd-menu a").forEach(function (link) {
        link.setAttribute("tabindex", "0");
        link.setAttribute("role", "button");
        link.setAttribute("aria-label", link.title || "编辑工具");
        link.addEventListener("keydown", function (event) {
          if (event.key === " " || event.key === "Enter") {
            event.preventDefault();
            link.click();
          }
        });
      });
      send({ type: "ready" });
    },
  });
  fileInput.addEventListener("change", function () {
    queue(fileInput.files);
    fileInput.value = "";
  });
  document.addEventListener(
    "paste",
    function (event) {
      var files = Array.from(event.clipboardData.items)
        .filter(function (item) {
          return item.kind === "file" && item.type.indexOf("image/") === 0;
        })
        .map(function (item) {
          return item.getAsFile();
        })
        .filter(Boolean);
      if (files.length) {
        event.preventDefault();
        event.stopPropagation();
        queue(files);
      }
    },
    true,
  );
  document.addEventListener("dragover", function (event) {
    if (event.dataTransfer.types.includes("Files")) event.preventDefault();
  });
  document.addEventListener(
    "drop",
    function (event) {
      if (event.dataTransfer.files.length) {
        event.preventDefault();
        event.stopPropagation();
        queue(event.dataTransfer.files);
      }
    },
    true,
  );
  window.addEventListener("message", function (event) {
    if (
      event.origin !== location.origin ||
      event.source !== parent ||
      !event.data ||
      event.data.channel !== "zako-editor"
    )
      return;
    var message = event.data;
    if (message.type === "theme") {
      ["ink", "muted", "accent", "line"].forEach(function (key) {
        document.documentElement.style.setProperty("--" + key, message[key]);
      });
      document.documentElement.dataset.theme = message.light ? "light" : "dark";
    }
    if (!editor || !editor.cm) return;
    if (message.type === "set") {
      settingValue = true;
      editor.cm.setValue(message.value || "");
      editor.cm.clearHistory();
      settingValue = false;
    } else if (message.type === "disabled") {
      disabled = !!message.value;
      editor.cm.setOption("readOnly", disabled ? "nocursor" : false);
      document.body.classList.toggle("is-disabled", disabled);
    } else if (message.type === "uploaded") {
      var upload = uploads.get(message.id);
      if (!upload) return;
      var position = upload.bookmark.find();
      if (!message.error && position) {
        var alt = upload.alt
          .replace(/\\/g, "\\\\")
          .replace(/\[/g, "\\[")
          .replace(/\]/g, "\\]");
        editor.cm.replaceRange(
          "![" + alt + "](" + message.url + ")\n",
          position,
        );
      }
      upload.bookmark.clear();
      uploads.delete(message.id);
    }
  });
})();
