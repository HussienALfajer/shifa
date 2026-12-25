// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'file_opening.dart';

part 'file_opening_list.g.dart';

@JsonSerializable()
class FileOpeningList {
  const FileOpeningList({
    required this.items,
    required this.nextCursor,
    required this.unavailable,
  });

  factory FileOpeningList.fromJson(Map<String, Object?> json) =>
      _$FileOpeningListFromJson(json);

  final List<FileOpening> items;
  @JsonKey(includeIfNull: true)
  final String? nextCursor;
  final List<String> unavailable;

  Map<String, Object?> toJson() => _$FileOpeningListToJson(this);
}
