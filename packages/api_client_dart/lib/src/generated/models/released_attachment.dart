// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'attachment_hidden.dart';
import 'attachment_type.dart';
import 'attachment_uploader.dart';
import 'clinical_action.dart';
import 'file_type.dart';
import 'release.dart';
import 'tooth_number.dart';

part 'released_attachment.g.dart';

@JsonSerializable()
class ReleasedAttachment {
  const ReleasedAttachment({
    required this.afterSigning,
    required this.allowed,
    required this.fileName,
    required this.fromFileNumber,
    required this.height,
    required this.hidden,
    required this.id,
    required this.mime,
    required this.pages,
    required this.paperDate,
    required this.release,
    required this.size,
    required this.teeth,
    required this.type,
    required this.uploadedAt,
    required this.uploadedBy,
    required this.version,
    required this.visitId,
    required this.width,
  });

  factory ReleasedAttachment.fromJson(Map<String, Object?> json) =>
      _$ReleasedAttachmentFromJson(json);

  final bool afterSigning;
  final List<ClinicalAction> allowed;
  @JsonKey(includeIfNull: true)
  final String? fileName;
  @JsonKey(includeIfNull: true)
  final int? fromFileNumber;
  @JsonKey(includeIfNull: true)
  final int? height;
  @JsonKey(includeIfNull: true)
  final AttachmentHidden? hidden;
  final String id;
  final FileType mime;
  @JsonKey(includeIfNull: true)
  final int? pages;
  final String paperDate;
  final Release release;
  final int size;
  final List<ToothNumber> teeth;
  final AttachmentType type;
  final DateTime uploadedAt;
  final AttachmentUploader uploadedBy;
  final int version;
  @JsonKey(includeIfNull: true)
  final String? visitId;
  @JsonKey(includeIfNull: true)
  final int? width;

  Map<String, Object?> toJson() => _$ReleasedAttachmentToJson(this);
}
