// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'next_free.dart';
import 'public_branch.dart';

part 'public_branch_choice.g.dart';

@JsonSerializable()
class PublicBranchChoice {
  const PublicBranchChoice({required this.branch, required this.next});

  factory PublicBranchChoice.fromJson(Map<String, Object?> json) =>
      _$PublicBranchChoiceFromJson(json);

  final PublicBranch branch;
  @JsonKey(includeIfNull: true)
  final NextFree? next;

  Map<String, Object?> toJson() => _$PublicBranchChoiceToJson(this);
}
