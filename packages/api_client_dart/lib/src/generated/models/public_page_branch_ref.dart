// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'public_page_branch_ref.g.dart';

@JsonSerializable()
class PublicPageBranchRef {
  const PublicPageBranchRef({required this.id, required this.name});

  factory PublicPageBranchRef.fromJson(Map<String, Object?> json) =>
      _$PublicPageBranchRefFromJson(json);

  final String id;
  final String name;

  Map<String, Object?> toJson() => _$PublicPageBranchRefToJson(this);
}
