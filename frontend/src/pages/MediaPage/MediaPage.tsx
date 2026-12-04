import {
  ActionIcon, Alert, Box, Button, Checkbox, Group, Image, Modal, Popover, Stack,
  Menu, Table, Text, TextInput, Tooltip, UnstyledButton,
} from "@mantine/core";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Fragment, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { HeaderSlotContext } from "@/app/layout/headerSlot";
import type { MediaAsset, MediaFolder, MediaKind } from "@/entities/media/types";
import { MediaAudioPlayer } from "@/features/media-library/MediaAudioPlayer";
import { MediaVideoThumb } from "@/features/media-library/MediaVideoThumb";
import { mediaApi, mediaKindOf, teacherMediaUrl } from "@/features/media-library/mediaApi";
import { errorMessage } from "@/shared/api/client";
import { formatBytes, formatDate } from "@/shared/lib/format";
import { useDebounced } from "@/shared/lib/useDebounced";
import { nextPageParam, useInfiniteScrollLoad, useTrimInfiniteOnLeave } from "@/shared/lib/useInfiniteScrollLoad";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { Icon } from "@/shared/ui/Icon";
import { Loading } from "@/shared/ui/Loading";
import { IconButton } from "@/shared/ui/IconButton";
import { InfiniteScrollFooter } from "@/shared/ui/InfiniteScrollFooter";
import { notify } from "@/shared/ui/notify";
import { PageHeader } from "@/shared/ui/PageHeader";
import { Select } from "@/shared/ui/Select";
import { SettingsHint } from "@/shared/ui/SettingsHint";
import { SettingsSectionTitle } from "@/shared/ui/SettingsSectionTitle";
import { TablePanel } from "@/shared/ui/TablePanel";
import { VideoPlayer } from "@/shared/ui/VideoPlayer";

const SIZE = 20;
const ALL_CHUNK = 100;
const MOVE_ROOT = "__root__";
const ROOT_KEY = "";

function splitFilename(filename: string): { base: string; extension: string } {
  const dot = filename.lastIndexOf(".");
  if (dot <= 0) {
    return { base: filename, extension: "" };
  }
  return { base: filename.slice(0, dot), extension: filename.slice(dot) };
}

function kindLabel(type: ReturnType<typeof mediaKindOf>) {
  if (type === "image") return "Изображение";
  if (type === "audio") return "Аудио";
  if (type === "video") return "Видео";
  return "Файл";
}

type Removing =
  | { kind: "folder"; id: string; name: string }
  | { kind: "files"; ids: string[] };

export function MediaPage() {
  const queryClient = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const renameInput = useRef<HTMLInputElement>(null);
  const skipRenameBlur = useRef(false);
  const [folderId, setFolderId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<MediaKind | "">("");
  const [creating, setCreating] = useState(false);
  const [createName, setCreateName] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [renameExtension, setRenameExtension] = useState("");
  const [removing, setRemoving] = useState<Removing | null>(null);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [selectingAll, setSelectingAll] = useState(false);
  const [preview, setPreview] = useState<{ src: string; name: string; kind: "image" | "video" } | null>(null);
  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);
  const search = useDebounced(q.trim());
  const list = useInfiniteQuery({
    queryKey: ["media", "browse", { folderId, search, kind }],
    queryFn: ({ pageParam }) => mediaApi.list({ folderId, q: search, kind, page: pageParam, size: SIZE }),
    initialPageParam: 0,
    getNextPageParam: nextPageParam,
  });
  useTrimInfiniteOnLeave(["media", "browse"]);
  const folderTree = useQuery({ queryKey: ["media", "folders"], queryFn: mediaApi.folders });
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["media"] });

  useEffect(() => {
    setSelected(new Set());
  }, [folderId, search, kind]);

  useEffect(() => {
    if (!renamingId || !renameInput.current) return;
    renameInput.current.focus();
    renameInput.current.select();
  }, [renamingId]);

  const upload = useMutation({
    mutationFn: async (files: File[]) => {
      for (const file of files) await mediaApi.upload(file, folderId);
    },
    onError: (error) => notify.error(errorMessage(error, "Не удалось загрузить файл")),
    onSettled: invalidate,
  });
  const createFolder = useMutation({
    mutationFn: (name: string) => mediaApi.createFolder(name, folderId),
    onSuccess: () => {
      setCreating(false);
      setCreateName("");
      invalidate();
    },
  });
  const renameFolder = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => mediaApi.renameFolder(id, name),
    onSuccess: () => {
      setRenamingId(null);
      setRenameValue("");
      setRenameExtension("");
      invalidate();
    },
    onError: (error) => notify.error(errorMessage(error, "Не удалось переименовать папку")),
  });
  const renameAsset = useMutation({
    mutationFn: ({ id, filename }: { id: string; filename: string }) => mediaApi.renameAsset(id, filename),
    onSuccess: () => {
      setRenamingId(null);
      setRenameValue("");
      setRenameExtension("");
      invalidate();
    },
    onError: (error) => notify.error(errorMessage(error, "Не удалось переименовать файл")),
  });
  const removeFolder = useMutation({
    mutationFn: (id: string) => mediaApi.deleteFolder(id),
    onSuccess: (_, id) => {
      setRemoving(null);
      if (id === folderId) setFolderId(null);
      invalidate();
    },
  });
  const bulkMove = useMutation({
    mutationFn: async ({ ids, target }: { ids: string[]; target: string | null }) => {
      for (const id of ids) await mediaApi.moveAsset(id, target);
    },
    onSuccess: () => setSelected(new Set()),
    onError: (error) => notify.error(errorMessage(error, "Не удалось переместить")),
    onSettled: invalidate,
  });
  const bulkDelete = useMutation({
    mutationFn: async (ids: string[]) => {
      for (const id of ids) await mediaApi.deleteAsset(id);
    },
    onSuccess: (_, ids) => {
      setSelected((current) => {
        const next = new Set(current);
        for (const id of ids) next.delete(id);
        return next;
      });
      setRemoving(null);
    },
    onSettled: invalidate,
  });

  const pages = list.data?.pages ?? [];
  const data = pages[0];
  const items = useMemo(() => pages.flatMap((page) => page.items), [pages]);
  const searching = Boolean(data?.searching);
  const allFolders = folderTree.data ?? [];
  const busy = upload.isPending || createFolder.isPending || renameFolder.isPending || renameAsset.isPending
    || removeFolder.isPending || bulkMove.isPending || bulkDelete.isPending;
  const selectedCount = selected.size;
  const total = data?.total ?? 0;
  const allSelected = total > 0 && selectedCount >= total;
  const loadMoreRef = useInfiniteScrollLoad({
    enabled: Boolean(data && items.length > 0),
    hasNextPage: Boolean(list.hasNextPage),
    isFetchingNextPage: list.isFetchingNextPage,
    fetchNextPage: list.fetchNextPage,
  });

  const children = useMemo(() => {
    const map = new Map<string, MediaFolder[]>();
    for (const folder of allFolders) {
      const key = folder.parentId ?? ROOT_KEY;
      map.set(key, [...(map.get(key) ?? []), folder]);
    }
    return map;
  }, [allFolders]);

  const moveOptions = useMemo(() => {
    const options: Array<{ value: string; label: string }> = [];
    if (folderId !== null || searching) options.push({ value: MOVE_ROOT, label: "Все материалы" });
    const walk = (parent: string, prefix: string) => {
      for (const folder of children.get(parent) ?? []) {
        const label = prefix ? `${prefix} / ${folder.name}` : folder.name;
        if (folder.id !== folderId || searching) options.push({ value: folder.id, label });
        walk(folder.id, label);
      }
    };
    walk(ROOT_KEY, "");
    return options;
  }, [children, folderId, searching]);

  const openFolder = (id: string | null) => {
    setFolderId(id);
    setQ("");
  };

  const beginRename = (folder: MediaFolder) => {
    skipRenameBlur.current = false;
    setRenamingId(folder.id);
    setRenameValue(folder.name);
    setRenameExtension("");
  };

  const beginRenameFile = (asset: MediaAsset) => {
    skipRenameBlur.current = false;
    const { base, extension } = splitFilename(asset.filename);
    setRenamingId(asset.id);
    setRenameValue(base);
    setRenameExtension(extension);
  };

  const cancelRename = () => {
    skipRenameBlur.current = true;
    setRenamingId(null);
    setRenameValue("");
    setRenameExtension("");
  };

  const commitRename = (folder: MediaFolder) => {
    if (skipRenameBlur.current) {
      skipRenameBlur.current = false;
      return;
    }
    const name = renameValue.trim();
    if (!name || name === folder.name) {
      setRenamingId(null);
      setRenameValue("");
      setRenameExtension("");
      return;
    }
    renameFolder.mutate({ id: folder.id, name });
  };

  const commitRenameFile = (asset: MediaAsset) => {
    if (skipRenameBlur.current) {
      skipRenameBlur.current = false;
      return;
    }
    const base = renameValue.trim();
    if (!base) {
      cancelRename();
      return;
    }
    const filename = `${base}${renameExtension}`;
    if (filename === asset.filename) {
      setRenamingId(null);
      setRenameValue("");
      setRenameExtension("");
      return;
    }
    renameAsset.mutate({ id: asset.id, filename });
  };

  const toggleOne = (id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = async () => {
    if (allSelected) {
      setSelected(new Set());
      return;
    }
    setSelectingAll(true);
    try {
      const ids: string[] = [];
      for (let next = 0; ; next++) {
        const chunk = await mediaApi.list({ folderId, q: search, kind, page: next, size: ALL_CHUNK });
        ids.push(...chunk.items.map((item) => item.id));
        if (chunk.items.length < ALL_CHUNK || ids.length >= chunk.total) break;
      }
      setSelected(new Set(ids));
    } catch (error) {
      notify.error(errorMessage(error, "Не удалось выбрать все файлы"));
    } finally {
      setSelectingAll(false);
    }
  };

  const submitCreate = () => {
    const name = createName.trim();
    if (!name) return;
    createFolder.mutate(name);
  };

  const runBulkMove = (targetValue: string) => {
    if (!targetValue || selectedCount === 0) return;
    const target = targetValue === MOVE_ROOT ? null : targetValue;
    bulkMove.mutate({ ids: Array.from(selected), target });
  };

  const headerSlot = useContext(HeaderSlotContext);
  const filtersActive = Boolean(kind);
  const currentTitle = searching ? "Результаты поиска" : folderId ? data?.folderName ?? "" : "Все материалы";

  const searchField = (
    <TextInput
      aria-label="Поиск по имени"
      placeholder="Поиск по всем папкам"
      value={q}
      w="var(--grid-col-span-3-width)"
      leftSection={<Icon name="search" />}
      leftSectionPointerEvents="none"
      onChange={(event) => setQ(event.currentTarget.value)}
    />
  );

  const renderFolderTile = (folder: MediaFolder) => {
    const renaming = renamingId === folder.id;
    const body = (
      <>
        <span className="media-folder-tile__icon" aria-hidden>
          <Icon name="folder" size={24} />
        </span>
        <Stack gap={0} className="media-folder-tile__text">
          {renaming ? (
            <input
              ref={renameInput}
              className="media-folder-tile__input"
              value={renameValue}
              disabled={renameFolder.isPending}
              aria-label={`Название папки «${folder.name}»`}
              onClick={(event) => event.stopPropagation()}
              onChange={(event) => setRenameValue(event.currentTarget.value)}
              onBlur={() => commitRename(folder)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  event.currentTarget.blur();
                }
                if (event.key === "Escape") {
                  event.preventDefault();
                  cancelRename();
                }
              }}
            />
          ) : (
            <Text fw={600} truncate title={folder.name}>
              {folder.name}
            </Text>
          )}
          <Text size="sm" c="dimmed" truncate>{formatDate(folder.createdAt)}</Text>
        </Stack>
      </>
    );
    return (
      <div
        key={folder.id}
        role="listitem"
        className="media-folder-tile"
        data-renaming={renaming || undefined}
      >
        {renaming ? (
          <div className="media-folder-tile__open">{body}</div>
        ) : (
          <UnstyledButton
            className="media-folder-tile__open"
            aria-label={`Открыть папку «${folder.name}»`}
            onClick={() => openFolder(folder.id)}
          >
            {body}
          </UnstyledButton>
        )}
        <Menu position="bottom-end" shadow="md" width={200}>
          <Menu.Target>
            <ActionIcon
              className="media-folder-tile__more"
              variant="subtle"
              color="gray"
              size="lg"
              aria-label={`Действия с папкой «${folder.name}»`}
              disabled={busy}
              onClick={(event) => event.stopPropagation()}
            >
              <Icon name="more" size={20} />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown onClick={(event) => event.stopPropagation()}>
            <Menu.Item leftSection={<Icon name="pencil" />} onClick={() => beginRename(folder)}>
              Переименовать
            </Menu.Item>
            <Menu.Item
              color="red"
              leftSection={<Icon name="trash" />}
              onClick={() => setRemoving({ kind: "folder", id: folder.id, name: folder.name })}
            >
              Удалить
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
      </div>
    );
  };

  const renderThumb = (asset: MediaAsset) => {
    const type = mediaKindOf(asset.mimeType);
    if (type === "image") {
      return (
        <UnstyledButton
          aria-label={`Открыть «${asset.filename}»`}
          style={{ display: "flex", borderRadius: "var(--mantine-radius-sm)" }}
          onClick={() => setPreview({ src: teacherMediaUrl(asset.id), name: asset.filename, kind: "image" })}
        >
          <Image src={teacherMediaUrl(asset.id)} alt="" w={40} h={40} radius="sm" fit="cover" />
        </UnstyledButton>
      );
    }
    if (type === "video") {
      return (
        <MediaVideoThumb
          src={teacherMediaUrl(asset.id)}
          width={40}
          height={40}
          label={`Открыть «${asset.filename}»`}
          onOpen={() => setPreview({ src: teacherMediaUrl(asset.id), name: asset.filename, kind: "video" })}
        />
      );
    }
    if (type === "audio") {
      return <MediaAudioPlayer compact src={teacherMediaUrl(asset.id)} label={asset.filename} />;
    }
    return <Box c="iba"><Icon name="file" size={20} /></Box>;
  };

  const renderFileName = (asset: MediaAsset) => {
    if (renamingId !== asset.id) {
      return (
        <Text
          fw={600}
          truncate
          title={`${asset.filename} – двойной клик, чтобы переименовать`}
          style={{ cursor: "text" }}
          onDoubleClick={(event) => {
            event.preventDefault();
            beginRenameFile(asset);
          }}
        >
          {asset.filename}
        </Text>
      );
    }
    return (
      <Group gap={0} wrap="nowrap" align="center" className="media-file-rename">
        <Box className="media-file-rename-grow">
          <span className="media-file-rename-sizer" aria-hidden>
            {renameValue || "\u00a0"}
          </span>
          <input
            ref={renameInput}
            value={renameValue}
            disabled={renameAsset.isPending}
            aria-label={`Название файла «${asset.filename}»`}
            onChange={(event) => setRenameValue(event.currentTarget.value)}
            onBlur={() => commitRenameFile(asset)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                event.currentTarget.blur();
              }
              if (event.key === "Escape") {
                event.preventDefault();
                cancelRename();
              }
            }}
          />
        </Box>
        {renameExtension ? (
          <Text component="span" fw={600} style={{ flex: "none", userSelect: "none" }}>
            {renameExtension}
          </Text>
        ) : null}
      </Group>
    );
  };

  const folders = data?.folders ?? [];
  const path = data?.path ?? [];
  const showFolders = !searching || folders.length > 0;

  const pageTitle = searching ? (
    <span className="media-page-title">
      <span>Материалы</span>
      <span className="media-title-sep" aria-hidden>·</span>
      <span className="media-title-muted">Результаты поиска</span>
    </span>
  ) : path.length > 0 ? (
    <span className="media-page-title" role="navigation" aria-label="Путь к папке">
      <UnstyledButton type="button" className="media-title-link" onClick={() => openFolder(null)}>
        Материалы
      </UnstyledButton>
      {path.map((item, index) => (
        <Fragment key={item.id}>
          <span className="media-title-sep" aria-hidden><Icon name="chevron" size={16} /></span>
          {index === path.length - 1 ? (
            <span className="media-title-current" aria-current="page">{item.name}</span>
          ) : (
            <UnstyledButton type="button" className="media-title-link" onClick={() => openFolder(item.id)}>
              {item.name}
            </UnstyledButton>
          )}
        </Fragment>
      ))}
    </span>
  ) : (
    "Материалы"
  );

  return (
    <Stack gap="sm">
      {headerSlot ? createPortal(searchField, headerSlot) : null}
      <PageHeader
        title={pageTitle}
        actions={
          <>
            <Popover width={280} position="bottom-end" shadow="md">
              <Popover.Target>
                <Button
                  variant={filtersActive ? "light" : "subtle"}
                  color={filtersActive ? "iba" : "gray"}
                  leftSection={<Icon name="filter" />}
                >
                  Фильтр
                </Button>
              </Popover.Target>
              <Popover.Dropdown>
                <Stack gap="sm">
                  <Select
                    size="sm"
                    label="Тип"
                    value={kind}
                    withinPortal={false}
                    onChange={(next) => setKind(next as MediaKind | "")}
                    options={[
                      { value: "", label: "Все типы" },
                      { value: "audio", label: "Аудио" },
                      { value: "image", label: "Изображения" },
                      { value: "video", label: "Видео" },
                    ]}
                  />
                  <Button
                    variant="subtle"
                    size="compact-sm"
                    disabled={!filtersActive}
                    style={{ alignSelf: "flex-end" }}
                    onClick={() => setKind("")}
                  >
                    Сбросить фильтр
                  </Button>
                </Stack>
              </Popover.Dropdown>
            </Popover>
            <Tooltip label="MP3, M4A, WAV, OGG, WEBM, PNG, JPG, WEBP, GIF" position="bottom">
              <Button
                leftSection={<Icon name="upload" />}
                loading={upload.isPending}
                disabled={searching}
                onClick={() => input.current?.click()}
              >
                {upload.isPending ? "Загрузка…" : "Загрузить"}
              </Button>
            </Tooltip>
          </>
        }
      />
      <input
        ref={input}
        className="sr-only"
        type="file"
        multiple
        accept="audio/*,image/*,video/mp4,video/quicktime,video/webm"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          if (files.length) upload.mutate(files);
        }}
      />

      {showFolders ? (
        <section aria-labelledby="media-folders-title" className="media-folders">
          <SettingsSectionTitle id="media-folders-title">
            {searching ? "Найденные папки" : "Папки"}
          </SettingsSectionTitle>
          <div role="list" className="media-folder-grid">
            {folders.map(renderFolderTile)}
            {!searching ? (
              <UnstyledButton
                className="media-folder-tile media-folder-tile--new"
                disabled={busy}
                onClick={() => {
                  setCreateName("");
                  setCreating(true);
                }}
              >
                <span className="media-folder-tile__icon" aria-hidden><Icon name="plus" size={24} /></span>
                <span className="media-folder-tile__text">
                  <Stack gap={0} style={{ minWidth: 0 }}>
                    <Text fw={600} truncate>Новая папка</Text>
                    <Text size="sm" c="dimmed" truncate>
                      {folderId ? `в «${data?.folderName ?? ""}»` : "в корне материалов"}
                    </Text>
                  </Stack>
                </span>
              </UnstyledButton>
            ) : null}
          </div>
        </section>
      ) : null}

          <Stack gap="sm">
            <Box
              className="media-dropzone media-files"
              data-dragging={dragging || undefined}
              onDragEnter={(event) => {
                if (!event.dataTransfer.types.includes("Files")) return;
                event.preventDefault();
                dragDepth.current += 1;
                setDragging(true);
              }}
              onDragOver={(event) => {
                if (event.dataTransfer.types.includes("Files")) event.preventDefault();
              }}
              onDragLeave={() => {
                dragDepth.current = Math.max(0, dragDepth.current - 1);
                if (dragDepth.current === 0) setDragging(false);
              }}
              onDrop={(event) => {
                event.preventDefault();
                dragDepth.current = 0;
                setDragging(false);
                const files = Array.from(event.dataTransfer.files).filter((file) => /^(audio|image|video)\//.test(file.type));
                if (files.length && !busy) upload.mutate(files);
              }}
            >
              <TablePanel>
                <Group justify="space-between" gap="md" wrap="nowrap" mih={42} px="md" py="sm" className="media-files__head">
                  <Text size="lg" fw={700} truncate style={{ minWidth: 0, flex: 1 }}>
                    {currentTitle}{data ? ` (${data.total})` : ""}
                  </Text>
                  <Group gap="md" wrap="nowrap">
                    {selectedCount > 0 ? (
                      <>
                        <Text size="sm" c="dimmed" fw={500}>Выбрано: {selectedCount}</Text>
                        <Menu position="bottom-end" shadow="md" width={280}>
                          <Menu.Target>
                            <Button
                              variant="subtle"
                              color="gray"
                              leftSection={<Icon name="folder" />}
                              disabled={busy || moveOptions.length === 0}
                            >
                              Переместить
                            </Button>
                          </Menu.Target>
                          <Menu.Dropdown mah={320} style={{ overflowY: "auto" }}>
                            {moveOptions.map((option) => (
                              <Menu.Item key={option.value} onClick={() => runBulkMove(option.value)}>
                                {option.label}
                              </Menu.Item>
                            ))}
                          </Menu.Dropdown>
                        </Menu>
                        <Button
                          variant="subtle"
                          color="red"
                          leftSection={<Icon name="trash" />}
                          disabled={busy}
                          onClick={() => setRemoving({ kind: "files", ids: Array.from(selected) })}
                        >
                          Удалить
                        </Button>
                      </>
                    ) : null}
                  </Group>
                </Group>

                {list.isLoading && <Box px="md" py="sm"><Loading /></Box>}
                {list.isError && (
                  <Box px="md" py="sm">
                    <Alert color="red" variant="light" role="alert">{errorMessage(list.error, "Не удалось загрузить материалы")}</Alert>
                  </Box>
                )}
                {data && items.length === 0 && (
                  <Stack gap={4} align="center" py={48} px="md" className="media-files__empty">
                    <Text fw={600}>{search || kind ? "Ничего не найдено" : "Файлов нет"}</Text>
                    <SettingsHint>
                      {search || kind ? "Измените запрос или тип файла" : "Загрузите файлы кнопкой «Загрузить» или перетащите их сюда"}
                    </SettingsHint>
                  </Stack>
                )}

                {items.length > 0 && (
                  <Table.ScrollContainer minWidth={720}>
                    <Table layout="fixed" className="media-file-table">
                      <Table.Thead>
                        <Table.Tr>
                          <Table.Th w={56}>
                            <Checkbox
                              aria-label="Выбрать все"
                              checked={allSelected}
                              indeterminate={selectedCount > 0 && !allSelected}
                              disabled={selectingAll}
                              onChange={() => void toggleAll()}
                            />
                          </Table.Th>
                          <Table.Th>Название</Table.Th>
                          <Table.Th w="14%" ta="center">Тип</Table.Th>
                          <Table.Th w="12%" ta="center">Размер</Table.Th>
                          <Table.Th w="14%" ta="center">Добавлен</Table.Th>
                          <Table.Th w={136} ta="center">Действие</Table.Th>
                        </Table.Tr>
                      </Table.Thead>
                      <Table.Tbody>
                        {items.map((asset) => {
                          const type = mediaKindOf(asset.mimeType);
                          const checked = selected.has(asset.id);
                          return (
                            <Table.Tr key={asset.id} data-checked={checked || undefined}>
                              <Table.Td>
                                <Checkbox checked={checked} aria-label={`Выбрать «${asset.filename}»`} onChange={() => toggleOne(asset.id)} />
                              </Table.Td>
                              <Table.Td>
                                <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
                                  <Box w={40} h={40} style={{ flex: "none", display: "grid", placeItems: "center" }}>
                                    {renderThumb(asset)}
                                  </Box>
                                  <Box style={{ minWidth: 0, flex: 1 }}>{renderFileName(asset)}</Box>
                                </Group>
                              </Table.Td>
                              <Table.Td ta="center" fz="md">{kindLabel(type)}</Table.Td>
                              <Table.Td ta="center" fz="md">{formatBytes(asset.sizeBytes)}</Table.Td>
                              <Table.Td ta="center" fz="md">{formatDate(asset.createdAt)}</Table.Td>
                              <Table.Td>
                                <Group gap="md" wrap="nowrap" justify="center">
                                  <IconButton
                                    size="lg"
                                    label="Переименовать"
                                    aria-label={`Переименовать «${asset.filename}»`}
                                    disabled={busy}
                                    onClick={() => beginRenameFile(asset)}
                                  >
                                    <Icon name="pencil" size={20} />
                                  </IconButton>
                                  <IconButton
                                    size="lg"
                                    color="red"
                                    label="Удалить"
                                    aria-label={`Удалить «${asset.filename}»`}
                                    disabled={busy}
                                    onClick={() => setRemoving({ kind: "files", ids: [asset.id] })}
                                  >
                                    <Icon name="trash" size={20} />
                                  </IconButton>
                                </Group>
                              </Table.Td>
                            </Table.Tr>
                          );
                        })}
                      </Table.Tbody>
                    </Table>
                  </Table.ScrollContainer>
                )}
              </TablePanel>
            </Box>
            <InfiniteScrollFooter
              sentinelRef={loadMoreRef}
              hasNextPage={Boolean(data && items.length > 0 && list.hasNextPage)}
              loading={list.isFetchingNextPage}
            />
          </Stack>

      <Modal opened={preview !== null} onClose={() => setPreview(null)} title={preview?.name} size="xl">
        {preview?.kind === "video" ? (
          <VideoPlayer src={preview.src} aria-label={preview.name} />
        ) : preview ? (
          <Image src={preview.src} alt={preview.name} radius="sm" fit="contain" mah="70vh" />
        ) : null}
      </Modal>

      <Modal
        opened={creating}
        title={folderId && !searching ? `Новая папка в «${data?.folderName ?? ""}»` : "Новая папка"}
        onClose={() => {
          setCreating(false);
          setCreateName("");
          createFolder.reset();
        }}
      >
        <Stack gap="md">
          <TextInput
            label="Название"
            value={createName}
            data-autofocus
            onChange={(event) => setCreateName(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                submitCreate();
              }
            }}
          />
          {createFolder.isError && (
            <Alert color="red" variant="light" role="alert">{errorMessage(createFolder.error, "Не удалось сохранить")}</Alert>
          )}
          <Group justify="flex-end" gap="md">
            <Button
              variant="default"
              onClick={() => {
                setCreating(false);
                setCreateName("");
                createFolder.reset();
              }}
            >
              Отмена
            </Button>
            <Button disabled={!createName.trim() || busy} loading={createFolder.isPending} onClick={submitCreate}>
              Сохранить
            </Button>
          </Group>
        </Stack>
      </Modal>

      {removing?.kind === "folder" && (
        <ConfirmDialog
          open
          title="Удалить папку?"
          confirmLabel="Удалить"
          danger
          busy={removeFolder.isPending}
          error={removeFolder.isError ? errorMessage(removeFolder.error, "Не удалось удалить") : undefined}
          onConfirm={() => removeFolder.mutate(removing.id)}
          onClose={() => {
            setRemoving(null);
            removeFolder.reset();
          }}
        >
          Папка «{removing.name}» и всё её содержимое (вложенные папки и файлы) будут удалены
        </ConfirmDialog>
      )}

      {removing?.kind === "files" && (
        <ConfirmDialog
          open
          title={removing.ids.length === 1 ? "Удалить файл?" : `Удалить файлы (${removing.ids.length})?`}
          confirmLabel="Удалить"
          danger
          busy={bulkDelete.isPending}
          error={bulkDelete.isError ? errorMessage(bulkDelete.error, "Не удалось удалить") : undefined}
          onConfirm={() => bulkDelete.mutate(removing.ids)}
          onClose={() => {
            setRemoving(null);
            bulkDelete.reset();
          }}
        >
          {removing.ids.length === 1
            ? "Файл пропадёт из материалов. В тестах, где он уже используется, он останется"
            : "Файлы пропадут из материалов. В тестах, где они уже используются, они останутся"}
        </ConfirmDialog>
      )}
    </Stack>
  );
}
