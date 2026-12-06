import copy
import threading
import uuid
from typing import Any, Dict, List, Optional, Tuple


class _InsertOneResult:
    def __init__(self, inserted_id: str):
        self.inserted_id = inserted_id


class _InsertManyResult:
    def __init__(self, inserted_ids: List[str]):
        self.inserted_ids = inserted_ids


class _DeleteResult:
    def __init__(self, deleted_count: int):
        self.deleted_count = deleted_count


class _UpdateResult:
    def __init__(self, matched_count: int, modified_count: int):
        self.matched_count = matched_count
        self.modified_count = modified_count


def _match_condition(value: Any, cond: Any) -> bool:
    if isinstance(cond, dict) and any(str(k).startswith("$") for k in cond.keys()):
        for op, target in cond.items():
            if op == "$ne":
                if value == target:
                    return False
            elif op == "$in":
                if value not in target:
                    return False
            elif op == "$lt":
                if value is None or not (value < target):
                    return False
            elif op == "$lte":
                if value is None or not (value <= target):
                    return False
            elif op == "$gt":
                if value is None or not (value > target):
                    return False
            elif op == "$gte":
                if value is None or not (value >= target):
                    return False
        return True
    return value == cond


def _matches(doc: Dict[str, Any], query: Optional[Dict[str, Any]]) -> bool:
    if not query:
        return True
    for key, expected in query.items():
        if key == "$or":
            if not any(_matches(doc, sub_q) for sub_q in expected):
                return False
        else:
            if not _match_condition(doc.get(key), expected):
                return False
    return True


def _sort_docs(docs: List[Dict[str, Any]], sort_spec: Any) -> List[Dict[str, Any]]:
    if not sort_spec:
        return docs
    pairs: List[Tuple[str, int]] = []
    if isinstance(sort_spec, list):
        pairs = list(sort_spec)
    elif isinstance(sort_spec, tuple):
        pairs = [sort_spec]
    elif isinstance(sort_spec, str):
        pairs = [(sort_spec, 1)]

    result = list(docs)
    for field, direction in reversed(pairs):
        reverse = direction < 0
        result.sort(key=lambda d: (d.get(field) is None, d.get(field) or ""), reverse=reverse)
    return result


class DatasetCursor:
    def __init__(self, docs: List[Dict[str, Any]]):
        self._docs = docs

    def sort(self, key_or_list: Any, direction: int = 1) -> "DatasetCursor":
        spec = key_or_list if isinstance(key_or_list, list) else [(key_or_list, direction)]
        self._docs = _sort_docs(self._docs, spec)
        return self

    def limit(self, count: int) -> "DatasetCursor":
        if count > 0:
            self._docs = self._docs[:count]
        return self

    def __iter__(self):
        return iter(self._docs)


class DatasetCollection:
    """Thread-safe in-memory collection populated from CSV datasets and runtime actions."""

    def __init__(self):
        self._lock = threading.RLock()
        self._docs: List[Dict[str, Any]] = []

    def find(self, query: Optional[Dict[str, Any]] = None, sort: Any = None) -> DatasetCursor:
        with self._lock:
            matched = [copy.deepcopy(d) for d in self._docs if _matches(d, query)]
        if sort:
            matched = _sort_docs(matched, sort)
        return DatasetCursor(matched)

    def find_one(self, query: Optional[Dict[str, Any]] = None, sort: Any = None) -> Optional[Dict[str, Any]]:
        docs = list(self.find(query, sort=sort))
        return docs[0] if docs else None

    def insert_one(self, doc: Dict[str, Any]) -> _InsertOneResult:
        with self._lock:
            stored = copy.deepcopy(doc)
            if not stored.get("_id"):
                stored["_id"] = uuid.uuid4().hex[:24]
            self._docs.append(stored)
            return _InsertOneResult(str(stored["_id"]))

    def insert_many(self, docs: List[Dict[str, Any]]) -> _InsertManyResult:
        ids = [self.insert_one(d).inserted_id for d in docs]
        return _InsertManyResult(ids)

    def update_one(self, query: Dict[str, Any], update: Dict[str, Any]) -> _UpdateResult:
        with self._lock:
            for d in self._docs:
                if _matches(d, query):
                    if "$set" in update:
                        d.update(copy.deepcopy(update["$set"]))
                    return _UpdateResult(1, 1)
            return _UpdateResult(0, 0)

    def update_many(self, query: Dict[str, Any], update: Dict[str, Any]) -> _UpdateResult:
        with self._lock:
            count = 0
            for d in self._docs:
                if _matches(d, query):
                    if "$set" in update:
                        d.update(copy.deepcopy(update["$set"]))
                    count += 1
            return _UpdateResult(count, count)

    def delete_one(self, query: Dict[str, Any]) -> _DeleteResult:
        with self._lock:
            for idx, d in enumerate(self._docs):
                if _matches(d, query):
                    self._docs.pop(idx)
                    return _DeleteResult(1)
            return _DeleteResult(0)

    def delete_many(self, query: Optional[Dict[str, Any]] = None) -> _DeleteResult:
        with self._lock:
            before = len(self._docs)
            self._docs = [d for d in self._docs if not _matches(d, query)]
            return _DeleteResult(before - len(self._docs))

    def count_documents(self, query: Optional[Dict[str, Any]] = None) -> int:
        with self._lock:
            return sum(1 for d in self._docs if _matches(d, query))


class DatasetStore:
    """Collection registry holding users, plants, schedules, caretakers, and waterlogs."""

    def __init__(self):
        self._lock = threading.RLock()
        self._collections: Dict[str, DatasetCollection] = {}

    def __getattr__(self, name: str) -> DatasetCollection:
        with self._lock:
            if name not in self._collections:
                self._collections[name] = DatasetCollection()
            return self._collections[name]


_store_instance: Optional[DatasetStore] = None
_store_lock = threading.Lock()


def get_store() -> DatasetStore:
    global _store_instance
    with _store_lock:
        if _store_instance is None:
            _store_instance = DatasetStore()
            print("[Store] Initialized dataset-backed in-memory store.")
        return _store_instance
