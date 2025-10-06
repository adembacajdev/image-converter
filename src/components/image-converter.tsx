"use client";

import { useState, useCallback, useMemo, useEffect, type DragEvent } from "react";
import Image from "next/image";
import {
  UploadCloud,
  FileImage,
  Download,
  X,
  Loader2,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

type ConversionFormat = "jpeg" | "png" | "webp";

interface ImageFileState {
  id: string;
  file: File;
  previewUrl: string;
  convertedBlob?: Blob;
  convertedUrl?: string;
  originalSize: number;
  convertedSize?: number;
  error?: string;
  isConverting: boolean;
}

function formatBytes(bytes: number, decimals = 2) {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["Bytes", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + " " + sizes[i];
}

export function ImageConverter() {
  const [files, setFiles] = useState<ImageFileState[]>([]);
  const [targetFormat, setTargetFormat] = useState<ConversionFormat>("png");
  const [quality, setQuality] = useState(80);
  const [isDragging, setIsDragging] = useState(false);
  const { toast } = useToast();

  const handleFiles = useCallback((selectedFiles: FileList | null) => {
    if (!selectedFiles) return;

    const newFiles: ImageFileState[] = Array.from(selectedFiles)
      .filter((file) => file.type.startsWith("image/"))
      .map((file) => ({
        id: `${file.name}-${file.lastModified}-${Math.random()}`,
        file,
        previewUrl: URL.createObjectURL(file),
        originalSize: file.size,
        isConverting: false,
      }));
      
    setFiles((prev) => {
        const prevFiles = prev.map(f => {
            if (f.convertedUrl) {
                URL.revokeObjectURL(f.convertedUrl);
            }
            return {
                ...f,
                convertedBlob: undefined,
                convertedUrl: undefined,
                convertedSize: undefined,
                error: undefined
            }
        });
        const existingIds = new Set(prevFiles.map(f => f.id));
        const trulyNewFiles = newFiles.filter(f => !existingIds.has(f.id));
        return [...prevFiles, ...trulyNewFiles];
    });
  }, []);

  const onDragEnter = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };
  const onDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };
  const onDragOver = (e: DragEvent<HTMLDivElement>) => e.preventDefault();
  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  const removeFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const resetConvertedFiles = () => {
    setFiles(prev => prev.map(f => {
        if (f.convertedUrl) {
            URL.revokeObjectURL(f.convertedUrl);
        }
        return {
            ...f,
            convertedBlob: undefined,
            convertedUrl: undefined,
            convertedSize: undefined,
            error: undefined
        }
    }));
  }

  const handleTargetFormatChange = (v: ConversionFormat) => {
    resetConvertedFiles();
    setTargetFormat(v);
  }

  const handleQualityChange = (v: number) => {
    resetConvertedFiles();
    setQuality(v);
  }
  
  useEffect(() => {
    return () => {
      files.forEach(f => {
        URL.revokeObjectURL(f.previewUrl);
        if (f.convertedUrl) {
          URL.revokeObjectURL(f.convertedUrl);
        }
      });
    }
  }, []);

  const convertImage = useCallback(
    async (file: File): Promise<{ blob: Blob, size: number }> => {
      return new Promise((resolve, reject) => {
        const img = document.createElement("img");
        img.src = URL.createObjectURL(file);
        img.onload = () => {
          const canvas = document.createElement("canvas");
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext("2d");
          if (!ctx) return reject(new Error("Could not get canvas context"));
          ctx.drawImage(img, 0, 0);
          canvas.toBlob(
            (blob) => {
              URL.revokeObjectURL(img.src);
              if (blob) {
                resolve({ blob, size: blob.size });
              } else {
                reject(new Error("Canvas to Blob conversion failed"));
              }
            },
            `image/${targetFormat}`,
            (targetFormat === "jpeg" || targetFormat === "webp") ? quality / 100 : undefined
          );
        };
        img.onerror = (err) => {
          URL.revokeObjectURL(img.src);
          reject(err);
        };
      });
    },
    [targetFormat, quality]
  );

  const handleConvert = useCallback(async () => {
    const filesToConvert = files.filter(f => !f.convertedBlob);
    if (filesToConvert.length === 0) {
      toast({
        title: "All images already converted",
        description: "Change settings or add new images to convert.",
      });
      return;
    }

    setFiles(prev => prev.map(f => (filesToConvert.some(ftc => ftc.id === f.id) ? { ...f, isConverting: true, error: undefined } : f)));

    for (const fileState of filesToConvert) {
      try {
        const { blob, size } = await convertImage(fileState.file);
        setFiles(prev =>
          prev.map(f =>
            f.id === fileState.id
              ? {
                  ...f,
                  convertedBlob: blob,
                  convertedUrl: URL.createObjectURL(blob),
                  convertedSize: size,
                  isConverting: false,
                }
              : f
          )
        );
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "An unknown error occurred";
        setFiles(prev =>
          prev.map(f =>
            f.id === fileState.id
              ? { ...f, error: errorMessage, isConverting: false }
              : f
          )
        );
        toast({
          variant: "destructive",
          title: `Failed to convert ${fileState.file.name}`,
          description: errorMessage,
        });
      }
    }
  }, [files, convertImage, toast]);

  const handleDownload = (fileState: ImageFileState) => {
    if (!fileState.convertedUrl || !fileState.convertedBlob) return;
    const link = document.createElement("a");
    link.href = fileState.convertedUrl;
    const name = fileState.file.name.substring(0, fileState.file.name.lastIndexOf('.')) || fileState.file.name;
    link.download = `${name}.${targetFormat}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const showQualitySlider = useMemo(
    () => targetFormat === "jpeg" || targetFormat === "webp",
    [targetFormat]
  );

  return (
    <div className="space-y-8">
      <Card>
        <CardContent className="p-6">
          <div
            onDragEnter={onDragEnter}
            onDragLeave={onDragLeave}
            onDragOver={onDragOver}
            onDrop={onDrop}
            className={cn(
              "relative flex flex-col items-center justify-center p-12 border-2 border-dashed rounded-lg transition-colors duration-200",
              isDragging ? "border-primary bg-accent" : "border-border"
            )}
          >
            <UploadCloud className="w-16 h-16 text-muted-foreground mb-4" />
            <p className="text-muted-foreground text-center">
              Drag & drop images here, or{" "}
              <label htmlFor="file-upload" className="text-primary font-semibold cursor-pointer hover:underline">
                browse files
              </label>
            </p>
            <Input id="file-upload" type="file" multiple accept="image/*" className="absolute w-0 h-0 opacity-0" onChange={(e) => handleFiles(e.target.files)} />
          </div>
        </CardContent>
      </Card>

      {files.length > 0 && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Conversion Settings</CardTitle>
              <CardDescription>Choose your desired format and quality.</CardDescription>
            </CardHeader>
            <CardContent className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              <div className="space-y-2">
                <Label htmlFor="format">Output Format</Label>
                <Select value={targetFormat} onValueChange={(v) => handleTargetFormatChange(v as ConversionFormat)}>
                  <SelectTrigger id="format">
                    <SelectValue placeholder="Select format" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="png">PNG</SelectItem>
                    <SelectItem value="jpeg">JPG</SelectItem>
                    <SelectItem value="webp">WEBP</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className={cn("space-y-2", showQualitySlider ? "opacity-100" : "opacity-50")}>
                <Label htmlFor="quality">Quality ({quality})</Label>
                <Slider id="quality" min={0} max={100} step={1} value={[quality]} onValueChange={(v) => handleQualityChange(v[0])} disabled={!showQualitySlider} />
              </div>
            </CardContent>
            <CardFooter>
              <Button onClick={handleConvert} disabled={files.some(f => f.isConverting)}>
                {files.some(f => f.isConverting) ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Converting...
                  </>
                ) : "Convert Images"}
              </Button>
            </CardFooter>
          </Card>

          <div className="space-y-4">
            <h2 className="text-2xl font-bold font-headline">Your Images</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {files.map((fs) => (
                <Card key={fs.id} className="overflow-hidden flex flex-col">
                  <CardHeader className="flex-row items-start justify-between">
                      <div className="w-[calc(100%-2rem)]">
                        <CardTitle className="text-base truncate">{fs.file.name}</CardTitle>
                        <CardDescription>{formatBytes(fs.originalSize)}</CardDescription>
                      </div>
                      <Button variant="ghost" size="icon" className="w-8 h-8 flex-shrink-0" onClick={() => removeFile(fs.id)}>
                        <X className="w-4 h-4" />
                      </Button>
                  </CardHeader>
                  <CardContent className="flex-grow">
                    {fs.isConverting ? (
                      <div className="flex flex-col items-center justify-center h-full">
                        <Loader2 className="w-8 h-8 text-muted-foreground animate-spin" />
                        <p className="mt-2 text-sm text-muted-foreground">Converting...</p>
                      </div>
                    ) : fs.error ? (
                        <div className="bg-destructive/10 text-destructive-foreground p-3 rounded-md text-sm">
                            <p className="font-bold">Conversion Failed</p>
                            <p>{fs.error}</p>
                        </div>
                    ) : (
                        <div className="flex items-center justify-center gap-2">
                            <div className="w-1/2 relative aspect-square">
                                <Image src={fs.previewUrl} alt={`Original ${fs.file.name}`} fill style={{ objectFit: 'contain' }} className="rounded-md bg-muted/30" />
                                <div className="absolute bottom-1 left-1 bg-secondary/80 text-secondary-foreground text-xs px-2 py-1 rounded">Original</div>
                            </div>
                            {fs.convertedUrl ? (
                                <>
                                    <ChevronRight className="w-8 h-8 text-muted-foreground flex-shrink-0" />
                                    <div className="w-1/2 relative aspect-square">
                                        <Image src={fs.convertedUrl} alt={`Converted ${fs.file.name}`} fill style={{ objectFit: 'contain' }} className="rounded-md bg-muted/30" />
                                        <div className="absolute bottom-1 left-1 bg-primary/80 text-primary-foreground text-xs px-2 py-1 rounded">{targetFormat.toUpperCase()}</div>
                                    </div>
                                </>
                            ) : (
                              <div className="w-1/2 flex items-center justify-center text-sm text-muted-foreground">
                                Ready to convert
                              </div>
                            )}
                        </div>
                    )}

                  </CardContent>
                  {fs.convertedBlob && !fs.isConverting && (
                    <CardFooter className="flex-col items-start gap-4">
                       <div className="text-sm text-muted-foreground w-full">
                           <div className="flex justify-between">
                               <span>Original Size:</span>
                               <span className="font-medium text-foreground">{formatBytes(fs.originalSize)}</span>
                           </div>
                           <div className="flex justify-between">
                               <span>Converted Size:</span>
                               <span className="font-medium text-foreground">{formatBytes(fs.convertedSize!)}</span>
                           </div>
                           <div className="flex justify-between">
                               <span>Reduction:</span>
                               <span className="font-medium text-green-600 dark:text-green-500">
                                   {(((fs.originalSize - fs.convertedSize!) / fs.originalSize) * 100).toFixed(1)}%
                                </span>
                           </div>
                       </div>
                      <Button onClick={() => handleDownload(fs)} className="w-full">
                        <Download className="mr-2 h-4 w-4" />
                        Download {targetFormat.toUpperCase()}
                      </Button>
                    </CardFooter>
                  )}
                </Card>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
