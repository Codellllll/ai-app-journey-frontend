"use client";

import { useRef, useState, type DragEvent } from "react";
import { Upload } from "lucide-react";
import { cn } from "cn";

import { FILE_ACCEPT_ATTRIBUTE, MAX_FILE_SIZE_MB } from "@/api/mock-knowledge";
import { Button } from "@/components/ui/button";

interface UploadDropzoneProps {
  readonly onFiles: (files: readonly File[]) => void;
}

export function UploadDropzone({ onFiles }: UploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) {
      return;
    }
    onFiles(Array.from(fileList));
    // 清空 value 以便连续上传同名文件也能触发 change
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    handleFiles(event.dataTransfer.files);
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cn(
        "flex flex-col items-center gap-3 rounded-xl border border-dashed px-4 py-8 text-center transition-colors",
        isDragging ? "border-primary bg-secondary/60" : "border-border bg-muted/30",
      )}
    >
      <span className="grid size-10 place-items-center rounded-full bg-muted text-muted-foreground">
        <Upload aria-hidden="true" className="size-4" />
      </span>
      <div className="flex flex-col gap-1">
        <p className="text-sm text-foreground">把文件拖到这里，或点击选择文件</p>
        <p className="max-w-lg text-xs leading-5 text-muted-foreground">
          支持 PDF、Word（doc / docx）、Markdown、TXT，单个文件不超过 {MAX_FILE_SIZE_MB}{" "}
          MB，可多选； 当前为模拟上传，不会真正解析文件内容。
        </p>
      </div>
      <input
        ref={inputRef}
        id="knowledge-file-input"
        type="file"
        multiple
        accept={FILE_ACCEPT_ATTRIBUTE}
        className="sr-only"
        aria-label="上传文档"
        onChange={(event) => handleFiles(event.target.files)}
      />
      <Button type="button" variant="outline" onClick={() => inputRef.current?.click()}>
        <Upload aria-hidden="true" />
        选择文件
      </Button>
    </div>
  );
}
